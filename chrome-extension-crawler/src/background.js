chrome.runtime.onInstalled.addListener(() => {
  console.log("Venue Crawler Assistant installed");
});

const activeJobs = new Map();

function normalizeForKey(value) {
  return (value || "").toString().trim().toLowerCase();
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function emitProgress(state) {
  chrome.runtime.sendMessage({
    type: "CRAWL_PROGRESS",
    state
  });
}

function waitForTabComplete(tabId, timeoutMs = 12000) {
  return new Promise((resolve) => {
    let settled = false;

    const finish = (result) => {
      if (settled) {
        return;
      }
      settled = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timeoutId);
      resolve(result);
    };

    const onUpdated = (updatedTabId, changeInfo) => {
      if (updatedTabId !== tabId) {
        return;
      }
      if (changeInfo.status === "complete") {
        finish(true);
      }
    };

    const timeoutId = setTimeout(() => finish(false), timeoutMs);
    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

function sendMessageToTab(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(response);
    });
  });
}

function clickNextInTab(tabId, nextSelector) {
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript(
      {
        target: { tabId },
        args: [nextSelector],
        func: (selector) => {
          const nextBtn = document.querySelector(selector);
          if (!nextBtn) {
            return { found: false, clicked: false, disabled: false };
          }

          const disabled =
            nextBtn.getAttribute("aria-disabled") === "true" ||
            nextBtn.hasAttribute("disabled") ||
            nextBtn.classList.contains("disabled");

          if (disabled) {
            return { found: true, clicked: false, disabled: true };
          }

          nextBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          return { found: true, clicked: true, disabled: false };
        }
      },
      (injectionResults) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }

        const result = injectionResults?.[0]?.result || {
          found: false,
          clicked: false,
          disabled: false
        };
        resolve(result);
      }
    );
  });
}

async function collectSinglePageRows(tabId, payload) {
  const response = await sendMessageToTab(tabId, {
    type: "CRAWL_PAGE",
    payload
  });

  if (!response?.ok) {
    throw new Error(response?.error || "Failed to collect current page");
  }

  return Array.isArray(response.rows) ? response.rows : [];
}

async function crawlMultiPage({ tabId, payload }) {
  const {
    nextSelector = "",
    maxPages = 1,
    itemSelector,
    nameSelector,
    locationSelector,
    timingSelector,
    priceSelector,
    contactSelector,
    statusSelector,
    notesSelector,
    scrollRounds,
    scrollDelayMs
  } = payload || {};

  const byKey = new Map();
  let pagesVisited = 0;
  let stoppedReason = "Completed requested pages";
  const runMaxPages = Math.max(1, maxPages);

  activeJobs.set(tabId, { cancelled: false });

  const perPagePayload = {
    itemSelector,
    nameSelector,
    locationSelector,
    timingSelector,
    priceSelector,
    contactSelector,
    statusSelector,
    notesSelector,
    scrollRounds,
    scrollDelayMs
  };

  for (let page = 0; page < runMaxPages; page += 1) {
    const job = activeJobs.get(tabId);
    if (job?.cancelled) {
      stoppedReason = "Stopped by user";
      break;
    }

    emitProgress({
      tabId,
      currentPage: page + 1,
      maxPages: runMaxPages,
      totalRows: byKey.size,
      message: "Collecting rows from current page"
    });

    const rows = await collectSinglePageRows(tabId, perPagePayload);
    for (const row of rows) {
      const key = `${normalizeForKey(row.venueName)}|${normalizeForKey(row.areaLocation)}`;
      if (!byKey.has(key)) {
        byKey.set(key, row);
      }
    }
    pagesVisited += 1;

    emitProgress({
      tabId,
      currentPage: page + 1,
      maxPages: runMaxPages,
      totalRows: byKey.size,
      message: "Page collected"
    });

    if (!nextSelector || page === runMaxPages - 1) {
      break;
    }

    const loopJob = activeJobs.get(tabId);
    if (loopJob?.cancelled) {
      stoppedReason = "Stopped by user";
      break;
    }

    emitProgress({
      tabId,
      currentPage: page + 1,
      maxPages: runMaxPages,
      totalRows: byKey.size,
      message: "Moving to next page"
    });

    const clickResult = await clickNextInTab(tabId, nextSelector);
    if (!clickResult.found) {
      stoppedReason = "Next button not found";
      break;
    }
    if (!clickResult.clicked) {
      stoppedReason = clickResult.disabled ? "Next button disabled" : "Could not click next button";
      break;
    }

    await waitForTabComplete(tabId, 12000);
    await sleep(1200);
  }

  activeJobs.delete(tabId);

  return {
    rows: Array.from(byKey.values()),
    pagesVisited,
    stoppedReason
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "CRAWL_STOP") {
    const tabId = Number(message.tabId);
    if (!activeJobs.has(tabId)) {
      sendResponse({ ok: false, error: "No active crawl for this tab" });
      return;
    }

    const current = activeJobs.get(tabId);
    current.cancelled = true;
    activeJobs.set(tabId, current);
    sendResponse({ ok: true });
    return;
  }

  if (message?.type !== "CRAWL_MULTIPAGE") {
    return;
  }

  crawlMultiPage(message)
    .then((result) => {
      sendResponse({ ok: true, ...result });
    })
    .catch((error) => {
      sendResponse({ ok: false, error: error.message || "Unknown error" });
    });

  return true;
});
