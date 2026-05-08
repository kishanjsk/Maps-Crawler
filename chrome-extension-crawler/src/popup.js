const presets = {
  "google-maps": {
    name: "Google Maps",
    itemSelector: ".Nv2PK",
    nameSelector: ".qBF1Pd",
    locationSelector: ".W4Efsd:last-of-type > span:last-of-type, .W4Efsd:last-of-type",
    timingSelector: ".W4Efsd span:has-text('Opens'), .W4Efsd span:has-text('Closes'), .W4Efsd span:has-text('am'), .W4Efsd span:has-text('pm')",
    priceSelector: ".W4Efsd span:has-text('₹'), .W4Efsd span:has-text('Rs')",
    contactSelector: "a[href^='tel:']",
    statusSelector: ".W4Efsd span:has-text('Open'), .W4Efsd span:has-text('Closed')",
    notesSelector: ".Ahnjwc",
    nextSelector: "",
    scrollRounds: 15,
    scrollDelayMs: 600,
    maxPages: 1
  },
  justdial: {
    name: "Justdial",
    itemSelector: ".jd_card",
    nameSelector: ".jd_name, .listing-name",
    locationSelector: ".jd_loc, .listing-address",
    timingSelector: ".jd_hours, .timing",
    priceSelector: ".jd_price, .price-range",
    contactSelector: "a[href^='tel:'], .phone",
    statusSelector: ".jd_status, .availability",
    notesSelector: ".jd_desc, .description",
    nextSelector: "a.next, button[aria-label*='Next']",
    scrollRounds: 6,
    scrollDelayMs: 800,
    maxPages: 2
  },
  playo: {
    name: "Playo",
    itemSelector: ".venue-card, .listing-item",
    nameSelector: ".venue-name, .item-title",
    locationSelector: ".venue-location, .location-text",
    timingSelector: ".opening-hours, .hours",
    priceSelector: ".venue-price, .price",
    contactSelector: ".phone-number, a[href^='tel:']",
    statusSelector: ".availability-badge, .status",
    notesSelector: ".venue-description, .description",
    nextSelector: "button[aria-label*='Next'], a[rel='next']",
    scrollRounds: 8,
    scrollDelayMs: 900,
    maxPages: 3
  },
  "generic-card": {
    name: "Generic Card Layout",
    itemSelector: ".card, .item, .result, [class*='card']",
    nameSelector: ".title, .name, h2, h3",
    locationSelector: ".location, .address, .area",
    timingSelector: ".time, .hours, .timing",
    priceSelector: ".price, .cost, .rate",
    contactSelector: ".phone, .contact, a[href^='tel:']",
    statusSelector: ".status, .availability",
    notesSelector: ".description, .notes, .info",
    nextSelector: "a.next, button[aria-label*='next']",
    scrollRounds: 8,
    scrollDelayMs: 900,
    maxPages: 1
  }
};

function applyPreset(presetKey) {
  if (!presets[presetKey]) {
    return;
  }
  const preset = presets[presetKey];
  itemSelectorEl.value = preset.itemSelector;
  nameSelectorEl.value = preset.nameSelector;
  locationSelectorEl.value = preset.locationSelector;
  timingSelectorEl.value = preset.timingSelector;
  priceSelectorEl.value = preset.priceSelector;
  contactSelectorEl.value = preset.contactSelector;
  statusSelectorEl.value = preset.statusSelector;
  notesSelectorEl.value = preset.notesSelector;
  scrollRoundsEl.value = preset.scrollRounds;
  scrollDelayMsEl.value = preset.scrollDelayMs;
  nextSelectorEl.value = preset.nextSelector;
  maxPagesEl.value = preset.maxPages;
  setStatus(`Preset loaded: ${preset.name}`);
}

const statusEl = document.getElementById("status");
const runHistoryEl = document.getElementById("runHistory");
const presetSelectEl = document.getElementById("presetSelect");
const crawlBtn = document.getElementById("crawlBtn");
const stopBtn = document.getElementById("stopBtn");
const exportBtn = document.getElementById("exportBtn");
const exportRunsBtn = document.getElementById("exportRunsBtn");
const clearBtn = document.getElementById("clearBtn");

const itemSelectorEl = document.getElementById("itemSelector");
const nameSelectorEl = document.getElementById("nameSelector");
const locationSelectorEl = document.getElementById("locationSelector");
const timingSelectorEl = document.getElementById("timingSelector");
const priceSelectorEl = document.getElementById("priceSelector");
const contactSelectorEl = document.getElementById("contactSelector");
const statusSelectorEl = document.getElementById("statusSelector");
const notesSelectorEl = document.getElementById("notesSelector");
const scrollRoundsEl = document.getElementById("scrollRounds");
const scrollDelayMsEl = document.getElementById("scrollDelayMs");
const nextSelectorEl = document.getElementById("nextSelector");
const maxPagesEl = document.getElementById("maxPages");
const enableMultiAreaEl = document.getElementById("enableMultiArea");
const coverAreasEl = document.getElementById("coverAreas");
const zoomLevelsEl = document.getElementById("zoomLevels");

function setStatus(message) {
  statusEl.textContent = message;
}

function csvEscape(value) {
  const text = (value ?? "").toString().replace(/"/g, '""');
  return `"${text}"`;
}

function toCsv(rows) {
  const header = [
    "Venue Name",
    "Area/Location",
    "Slot Timings",
    "Price (Per Hour)",
    "Owner Contact",
    "Status (Booked/Open)",
    "Notes",
    "Source URL",
    "Last Updated At"
  ];

  const lines = [header.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.venueName,
        row.areaLocation,
        row.slotTimings,
        row.pricePerHour,
        row.ownerContact,
        row.status,
        row.notes,
        row.sourceUrl,
        row.lastUpdatedAt
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return lines.join("\n");
}

function toRunHistoryCsv(rows) {
  const header = [
    "Run ID",
    "Started At",
    "Ended At",
    "Rows Added",
    "Total Stored",
    "Pages Visited",
    "Stopped Reason"
  ];

  const lines = [header.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.runId,
        row.startedAt,
        row.endedAt,
        row.rowsAdded,
        row.totalStored,
        row.pagesVisited,
        row.stoppedReason
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return lines.join("\n");
}

async function getStoredRows() {
  const data = await chrome.storage.local.get(["venues"]);
  return Array.isArray(data.venues) ? data.venues : [];
}

async function saveStoredRows(rows) {
  await chrome.storage.local.set({ venues: rows });
}

async function getRunHistory() {
  const data = await chrome.storage.local.get(["crawlRuns"]);
  return Array.isArray(data.crawlRuns) ? data.crawlRuns : [];
}

async function saveRunHistory(runs) {
  await chrome.storage.local.set({ crawlRuns: runs });
}

function renderRunHistory(runs) {
  if (!runs.length) {
    runHistoryEl.textContent = "No runs yet";
    return;
  }

  const lines = runs.slice(0, 8).map((run) => {
    return [
      `Run: ${run.runId}`,
      `Rows Added: ${run.rowsAdded}`,
      `Pages: ${run.pagesVisited}`,
      `Reason: ${run.stoppedReason || "-"}`,
      `At: ${run.endedAt || run.startedAt}`
    ].join(" | ");
  });

  runHistoryEl.textContent = lines.join("\n");
}

async function appendRunHistory(entry) {
  const runs = await getRunHistory();
  const merged = [entry, ...runs].slice(0, 100);
  await saveRunHistory(merged);
  renderRunHistory(merged);
}

function normalizeForKey(value) {
  return (value || "").toString().trim().toLowerCase();
}

async function getActiveTabId() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tabs.length) {
    throw new Error("No active tab found");
  }
  return tabs[0].id;
}

function sendRuntimeMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(response);
    });
  });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== "CRAWL_PROGRESS") {
    return;
  }

  const state = message.state || {};
  const pageText =
    typeof state.currentPage === "number" && typeof state.maxPages === "number"
      ? `Page ${state.currentPage}/${state.maxPages}`
      : "Progress";
  const rowsText = typeof state.totalRows === "number" ? ` | Rows ${state.totalRows}` : "";
  const detail = state.message ? ` | ${state.message}` : "";
  setStatus(`${pageText}${rowsText}${detail}`);
});

crawlBtn.addEventListener("click", async () => {
  const runId = `run-${Date.now()}`;
  const startedAt = new Date().toISOString();

  try {
    const isMultiArea = enableMultiAreaEl?.checked || false;
    
    if (isMultiArea) {
      setStatus("Starting Google Maps multi-area crawl...");
    } else {
      setStatus("Crawling current page...");
    }

    const payload = {
      itemSelector: itemSelectorEl.value.trim(),
      nameSelector: nameSelectorEl.value.trim(),
      locationSelector: locationSelectorEl.value.trim(),
      timingSelector: timingSelectorEl.value.trim(),
      priceSelector: priceSelectorEl.value.trim(),
      contactSelector: contactSelectorEl.value.trim(),
      statusSelector: statusSelectorEl.value.trim(),
      notesSelector: notesSelectorEl.value.trim(),
      scrollRounds: Number(scrollRoundsEl.value || 8),
      scrollDelayMs: Number(scrollDelayMsEl.value || 600),
      nextSelector: nextSelectorEl.value.trim(),
      maxPages: Number(maxPagesEl.value || 1),
      coverAreas: Number(coverAreasEl?.value || 5),
      zoomLevels: Number(zoomLevelsEl?.value || 2)
    };

    const tabId = await getActiveTabId();
    let response;
    
    if (isMultiArea) {
      setStatus("Multi-area crawl: scrolling & panning map...");
      // Send directly to content script for comprehensive Google Maps crawl
      response = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, {
          type: "CRAWL_GMAPS_COMPREHENSIVE",
          payload
        }, (res) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(res);
          }
        });
      });
    } else {
      setStatus("Starting crawl...");
      response = await sendRuntimeMessage({
        type: "CRAWL_MULTIPAGE",
        tabId,
        payload
      });
    }

    if (!response?.ok) {
      throw new Error(response?.error || "Unknown crawl error");
    }

    const existing = await getStoredRows();
    const byKey = new Map(
      existing.map((item) => [
        `${normalizeForKey(item.venueName)}|${normalizeForKey(item.areaLocation)}|${normalizeForKey(item.ownerContact)}`,
        item
      ])
    );

    for (const row of response.rows) {
      const key = `${normalizeForKey(row.venueName)}|${normalizeForKey(row.areaLocation)}|${normalizeForKey(row.ownerContact)}`;
      if (!byKey.has(key)) {
        byKey.set(key, row);
      }
    }

    const merged = Array.from(byKey.values());
    await saveStoredRows(merged);

    const pageInfo = response.pagesVisited ? ` Pages: ${response.pagesVisited}.` : "";
    const areasInfo = response.areasExplored ? ` Areas explored: ${response.areasExplored}.` : "";
    const reasonInfo = response.stoppedReason ? ` ${response.stoppedReason}.` : "";
    const addedCount = Math.max(0, merged.length - existing.length);

    await appendRunHistory({
      runId,
      startedAt,
      endedAt: new Date().toISOString(),
      rowsAdded: addedCount,
      totalStored: merged.length,
      pagesVisited: response.pagesVisited || response.areasExplored || 0,
      stoppedReason: response.stoppedReason || "Completed"
    });

    setStatus(`Added ${addedCount} venues.${pageInfo}${areasInfo}${reasonInfo} Total: ${merged.length}`);
  } catch (error) {
    await appendRunHistory({
      runId,
      startedAt,
      endedAt: new Date().toISOString(),
      rowsAdded: 0,
      totalStored: (await getStoredRows()).length,
      pagesVisited: 0,
      stoppedReason: `Failed: ${error.message || error}`
    });
    setStatus(`Crawl failed: ${error.message || error}`);
  }
});

stopBtn.addEventListener("click", async () => {
  try {
    const tabId = await getActiveTabId();
    const response = await sendRuntimeMessage({ type: "CRAWL_STOP", tabId });
    if (!response?.ok) {
      throw new Error(response?.error || "Failed to stop crawl");
    }
    setStatus("Stop requested. Current crawl will halt shortly.");
  } catch (error) {
    setStatus(`Stop failed: ${error.message || error}`);
  }
});

exportBtn.addEventListener("click", async () => {
  const rows = await getStoredRows();
  if (!rows.length) {
    setStatus("No data to export");
    return;
  }

  const csv = toCsv(rows);
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);

  await chrome.downloads.download({
    url,
    filename: `venue-crawl-${Date.now()}.csv`,
    saveAs: true
  });

  setStatus(`Exported ${rows.length} rows`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

exportRunsBtn.addEventListener("click", async () => {
  const runs = await getRunHistory();
  if (!runs.length) {
    setStatus("No run history to export");
    return;
  }

  const csv = toRunHistoryCsv(runs);
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);

  await chrome.downloads.download({
    url,
    filename: `crawl-runs-${Date.now()}.csv`,
    saveAs: true
  });

  setStatus(`Exported ${runs.length} run records`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

clearBtn.addEventListener("click", async () => {
  await saveStoredRows([]);
  setStatus("Stored data cleared");
});

presetSelectEl.addEventListener("change", (event) => {
  const key = event.target.value;
  if (key) {
    applyPreset(key);
  }
});

(async () => {
  const rows = await getStoredRows();
  const runs = await getRunHistory();
  renderRunHistory(runs);
  setStatus(`Ready. Stored rows: ${rows.length}`);
})();
