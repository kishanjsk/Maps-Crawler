function readText(el) {
  return (el?.textContent || "").replace(/\s+/g, " ").trim();
}

function normalizeForKey(value) {
  return (value || "").toString().trim().toLowerCase();
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function firstMatchByRegex(text, regex) {
  const match = (text || "").match(regex);
  return match ? match[0].trim() : "";
}

function inferStatus(text) {
  const t = normalizeForKey(text);
  if (!t) {
    return "Unknown";
  }
  if (t.includes("booked") || t.includes("closed") || t.includes("unavailable")) {
    return "Booked";
  }
  if (t.includes("open") || t.includes("available")) {
    return "Open";
  }
  return "Unknown";
}

function extractField(item, selector, fallbackTextRegex) {
  const fromSelector = selector ? readText(item.querySelector(selector)) : "";
  if (fromSelector) {
    return fromSelector;
  }
  if (!fallbackTextRegex) {
    return "";
  }
  return firstMatchByRegex(readText(item), fallbackTextRegex);
}

function extractGoogleMapsFields(item) {
  const w4Elements = Array.from(item.querySelectorAll('.W4Efsd'));
  const allText = w4Elements.map(el => readText(el)).join(' ');
  
  let address = '';
  let timing = '';
  let status = '';
  let price = '';
  
  for (const el of w4Elements) {
    const text = readText(el);
    const addressMatch = text.match(/[A-Za-z0-9,]+\s*(?:Road|Rd|Street|St|Avenue|Ave|Nagar|Colony|Complex|Hub|Mall|Tower|Floor|Building|Bldg|Plot|Sector|Phase|Block|Near|Opposite|Behind|,)[^·]*/i);
    if (addressMatch) {
      address = addressMatch[0].replace(/^[·\s]+/, '').trim();
    }
  }
  
  if (!address && w4Elements.length > 0) {
    const lastW4 = readText(w4Elements[w4Elements.length - 1]);
    const parts = lastW4.split('·');
    if (parts.length >= 2) {
      for (let i = 1; i < parts.length; i++) {
        const part = parts[i].trim();
        if (!part.match(/^(Open|Closed|Opens|Closes)/i) && part.length > 5) {
          address = part;
          break;
        }
      }
    }
  }
  
  const timingMatch = allText.match(/(Opens?|Closes?)\s*[·:]?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM)/i);
  if (timingMatch) timing = timingMatch[0].trim();
  
  const statusMatch = allText.match(/\b(Open|Closed|Open 24 hours)\b/i);
  if (statusMatch) status = statusMatch[0].trim();
  
  const priceMatch = allText.match(/(?:₹|Rs\.?)\s*[\d,]+(?:\s*[-–]\s*(?:₹|Rs\.?)?\s*[\d,]+)?|₹{1,4}/i);
  if (priceMatch) price = priceMatch[0].trim();
  
  return { address, timing, status, price };
}

function extractRowsFromPage({
  itemSelector,
  nameSelector,
  locationSelector,
  timingSelector,
  priceSelector,
  contactSelector,
  statusSelector,
  notesSelector
}) {
  const items = Array.from(document.querySelectorAll(itemSelector));
  const isGoogleMaps = window.location.href.includes('google.com/maps') || 
                       window.location.href.includes('maps.google.com') ||
                       document.querySelector('.m6QErb') !== null;

  const rows = items.map((item) => {
    const venueName = readText(item.querySelector(nameSelector));
    
    let areaLocation = '';
    let slotTimings = '';
    let pricePerHour = '';
    let rawStatus = '';
    
    if (isGoogleMaps) {
      const gmFields = extractGoogleMapsFields(item);
      areaLocation = gmFields.address;
      slotTimings = gmFields.timing;
      pricePerHour = gmFields.price;
      rawStatus = gmFields.status;
    } else {
      areaLocation = readText(item.querySelector(locationSelector));
      slotTimings = extractField(
        item,
        timingSelector,
        /\b\d{1,2}[:.]\.?\d{0,2}\s?(?:am|pm)\s?[-–]\s?\d{1,2}[:.]\.?\d{0,2}\s?(?:am|pm)\b/i
      );
      pricePerHour = extractField(item, priceSelector, /(?:rs\.?|inr|₹)\s?\d[\d,]*/i);
      rawStatus = extractField(item, statusSelector, /\b(open|closed|booked|available|unavailable)\b/i);
    }
    
    const ownerContact = extractField(item, contactSelector, /\+?\d[\d\s-]{7,}\d/);
    const notes = extractField(item, notesSelector, null) || "Collected from current page";

    return {
      venueName,
      areaLocation,
      slotTimings,
      pricePerHour,
      ownerContact,
      status: inferStatus(rawStatus),
      notes,
      sourceUrl: window.location.href,
      lastUpdatedAt: new Date().toISOString()
    };
  });

  return rows.filter((row) => row.venueName || row.areaLocation);
}

async function autoScroll(rounds, delayMs) {
  const candidates = Array.from(
    document.querySelectorAll(
      "[role='feed'], [aria-label*='Results'], [role='list'], .mapsContainer, .XxIAqe, [class*='scrollable'], main"
    )
  );

  let scrollContainer = candidates.find(
    (el) => el.scrollHeight > el.clientHeight + 20
  );

  if (!scrollContainer) {
    scrollContainer = document.scrollingElement || document.body;
  }

  let stagnantRounds = 0;
  let lastItemCount = document.querySelectorAll('.Nv2PK').length;

  for (let i = 0; i < rounds; i += 1) {
    const beforeTop = scrollContainer.scrollTop;
    const beforeHeight = scrollContainer.scrollHeight;

    const step = Math.max(400, Math.floor(scrollContainer.clientHeight * 0.9));
    scrollContainer.scrollBy({ top: step, behavior: "smooth" });

    await sleep(delayMs);

    const currentItemCount = document.querySelectorAll('.Nv2PK').length;
    const moved = scrollContainer.scrollTop > beforeTop;
    const grew = scrollContainer.scrollHeight > beforeHeight;
    const newItems = currentItemCount > lastItemCount;

    if (!moved && !grew && !newItems) {
      stagnantRounds += 1;
      if (stagnantRounds >= 3) {
        break;
      }
    } else {
      stagnantRounds = 0;
      lastItemCount = currentItemCount;
    }
  }

  await sleep(Math.min(delayMs, 800));
}

async function scrollExhaustively(delayMs = 600, maxScrolls = 50) {
  const candidates = Array.from(
    document.querySelectorAll("[role='feed'], [aria-label*='Results']")
  );
  let scrollContainer = candidates.find(el => el.scrollHeight > el.clientHeight + 20);
  if (!scrollContainer) return 0;

  let lastCount = 0;
  let stagnant = 0;
  
  for (let i = 0; i < maxScrolls; i++) {
    const currentCount = document.querySelectorAll('.Nv2PK').length;
    
    scrollContainer.scrollBy({ top: scrollContainer.clientHeight * 0.85, behavior: 'smooth' });
    await sleep(delayMs);
    
    const newCount = document.querySelectorAll('.Nv2PK').length;
    
    if (newCount === lastCount) {
      stagnant++;
      if (stagnant >= 4) break;
    } else {
      stagnant = 0;
    }
    lastCount = newCount;
  }
  
  return document.querySelectorAll('.Nv2PK').length;
}

async function panMapAndSearch(direction, panAmount = 200) {
  const canvas = document.querySelector('canvas');
  if (!canvas) return false;
  
  const rect = canvas.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  
  let endX = centerX, endY = centerY;
  
  switch (direction) {
    case 'up': endY = centerY - panAmount; break;
    case 'down': endY = centerY + panAmount; break;
    case 'left': endX = centerX - panAmount; break;
    case 'right': endX = centerX + panAmount; break;
  }
  
  // Simulate mouse drag on map
  canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: centerX, clientY: centerY, bubbles: true }));
  await sleep(50);
  
  for (let step = 0; step <= 10; step++) {
    const x = centerX + (endX - centerX) * (step / 10);
    const y = centerY + (endY - centerY) * (step / 10);
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }));
    await sleep(20);
  }
  
  canvas.dispatchEvent(new MouseEvent('mouseup', { clientX: endX, clientY: endY, bubbles: true }));
  await sleep(800);
  
  // Look for "Search this area" button
  const searchBtn = Array.from(document.querySelectorAll('button')).find(btn => 
    btn.textContent?.includes('Search this area') || 
    btn.getAttribute('aria-label')?.includes('Search this area')
  );
  
  if (searchBtn) {
    searchBtn.click();
    await sleep(2000);
    return true;
  }
  
  return false;
}

async function zoomMap(zoomIn = false) {
  const label = zoomIn ? 'Zoom in' : 'Zoom out';
  const zoomBtn = document.querySelector(`button[aria-label*='${label}']`);
  if (zoomBtn) {
    zoomBtn.click();
    await sleep(1500);
    return true;
  }
  return false;
}

async function crawlGoogleMapsComprehensive(payload = {}) {
  const {
    itemSelector = '.Nv2PK',
    nameSelector = '.qBF1Pd',
    coverAreas = 5,
    zoomLevels = 2,
    scrollDelayMs = 600
  } = payload;
  
  const byKey = new Map();
  const directions = ['up', 'right', 'down', 'left'];
  let areasExplored = 0;
  
  const collectCurrentView = async () => {
    await scrollExhaustively(scrollDelayMs, 40);
    
    const items = Array.from(document.querySelectorAll(itemSelector));
    for (const item of items) {
      const name = readText(item.querySelector(nameSelector));
      if (!name) continue;
      
      const fields = extractGoogleMapsFields(item);
      const key = `${normalizeForKey(name)}|${normalizeForKey(fields.address)}`;
      
      if (!byKey.has(key)) {
        byKey.set(key, {
          venueName: name,
          areaLocation: fields.address,
          slotTimings: fields.timing,
          pricePerHour: fields.price,
          ownerContact: '',
          status: inferStatus(fields.status),
          notes: 'Collected from Google Maps',
          sourceUrl: window.location.href,
          lastUpdatedAt: new Date().toISOString()
        });
      }
    }
  };
  
  // Collect initial view
  await collectCurrentView();
  
  // Explore surrounding areas
  for (let area = 0; area < coverAreas && areasExplored < coverAreas; area++) {
    const direction = directions[area % directions.length];
    const panned = await panMapAndSearch(direction, 250);
    
    if (panned) {
      await collectCurrentView();
      areasExplored++;
    }
  }
  
  // Optionally zoom out and explore more
  if (zoomLevels > 0) {
    for (let z = 0; z < zoomLevels; z++) {
      const zoomed = await zoomMap(false);
      if (zoomed) {
        await sleep(1500);
        await collectCurrentView();
      }
    }
  }
  
  return {
    rows: Array.from(byKey.values()),
    areasExplored,
    totalUniqueVenues: byKey.size
  };
}

async function crawlDeep(payload) {
  const {
    itemSelector,
    nameSelector,
    locationSelector,
    timingSelector,
    priceSelector,
    contactSelector,
    statusSelector,
    notesSelector,
    scrollRounds = 8,
    scrollDelayMs = 900,
    nextSelector = "",
    maxPages = 1
  } = payload;

  const byKey = new Map();
  let pagesVisited = 0;

  for (let page = 0; page < Math.max(1, maxPages); page += 1) {
    await autoScroll(Math.max(1, scrollRounds), Math.max(100, scrollDelayMs));

    const rows = extractRowsFromPage({
      itemSelector,
      nameSelector,
      locationSelector,
      timingSelector,
      priceSelector,
      contactSelector,
      statusSelector,
      notesSelector
    });
    for (const row of rows) {
      const key = `${normalizeForKey(row.venueName)}|${normalizeForKey(row.areaLocation)}|${normalizeForKey(row.ownerContact)}`;
      if (!byKey.has(key)) {
        byKey.set(key, row);
      }
    }

    pagesVisited += 1;

    if (!nextSelector || page === maxPages - 1) {
      break;
    }

    const nextBtn = document.querySelector(nextSelector);
    if (!nextBtn) {
      break;
    }

    const disabled =
      nextBtn.getAttribute("aria-disabled") === "true" ||
      nextBtn.hasAttribute("disabled") ||
      nextBtn.classList.contains("disabled");

    if (disabled) {
      break;
    }

    const previousCount = document.querySelectorAll(itemSelector).length;
    nextBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await sleep(1500);

    let changed = false;
    for (let waitRound = 0; waitRound < 10; waitRound += 1) {
      const currentCount = document.querySelectorAll(itemSelector).length;
      if (currentCount !== previousCount || currentCount > 0) {
        changed = true;
        break;
      }
      await sleep(400);
    }

    if (!changed) {
      break;
    }
  }

  return {
    rows: Array.from(byKey.values()),
    pagesVisited
  };
}

async function crawlPageOnly(payload) {
  const {
    itemSelector,
    nameSelector,
    locationSelector,
    timingSelector,
    priceSelector,
    contactSelector,
    statusSelector,
    notesSelector,
    scrollRounds = 8,
    scrollDelayMs = 900
  } = payload || {};

  await autoScroll(Math.max(1, scrollRounds), Math.max(100, scrollDelayMs));
  return extractRowsFromPage({
    itemSelector,
    nameSelector,
    locationSelector,
    timingSelector,
    priceSelector,
    contactSelector,
    statusSelector,
    notesSelector
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "CRAWL_PAGE") {
    crawlPageOnly(message.payload || {})
      .then((rows) => {
        sendResponse({ ok: true, rows });
      })
      .catch((error) => {
        sendResponse({ ok: false, error: error.message || "Unknown error" });
      });

    return true;
  }

  if (message?.type === "CRAWL_GMAPS_COMPREHENSIVE") {
    crawlGoogleMapsComprehensive(message.payload || {})
      .then((result) => {
        sendResponse({ 
          ok: true, 
          rows: result.rows, 
          areasExplored: result.areasExplored,
          totalUniqueVenues: result.totalUniqueVenues
        });
      })
      .catch((error) => {
        sendResponse({ ok: false, error: error.message || "Unknown error" });
      });

    return true;
  }

  if (message?.type !== "CRAWL_DEEP") {
    return;
  }

  crawlDeep(message.payload || {})
    .then((result) => {
      sendResponse({ ok: true, rows: result.rows, pagesVisited: result.pagesVisited });
    })
    .catch((error) => {
      sendResponse({ ok: false, error: error.message || "Unknown error" });
    });

  return true;
});
