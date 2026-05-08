import { config } from "./config.js";
import { buildGrid } from "./grid.js";
import { geocodeLocation, nearbySearch, placeDetails } from "./googlePlaces.js";
import { geocodeLocationOsm, nearbySearchOsm, placeDetailsOsm } from "./osmPlaces.js";
import { upsertVenues } from "./storage.js";

const runState = {
  active: false,
  status: "idle",
  progress: "",
  stats: {
    scannedPoints: 0,
    fetchedPlaces: 0,
    inserted: 0,
    total: 0
  },
  error: "",
  startedAt: null,
  endedAt: null
};

const schedulerState = {
  enabled: false,
  intervalMinutes: config.schedulerIntervalMinutes,
  nextRunAt: null,
  payload: null
};

let schedulerTimer = null;

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toVenueRecord(place, details, query, locationLabel, provider) {
  const openNow = details?.opening_hours?.open_now;

  return {
    venueName: details?.name || place.name || "",
    areaLocation: details?.formatted_address || place.vicinity || locationLabel,
    slotTimings: details?.opening_hours?.weekday_text?.join(" | ") || "",
    pricePerHour: "",
    ownerContact: details?.formatted_phone_number || "",
    status: typeof openNow === "boolean" ? (openNow ? "Open" : "Booked/Open unknown") : "Unknown",
    notes: [query ? `Matched query: ${query}` : "", `Provider: ${provider}`].filter(Boolean).join(" | "),
    sourceUrl: details?.website || "",
    lastUpdatedAt: new Date().toISOString()
  };
}

export function getRunState() {
  return {
    ...runState,
    scheduler: schedulerState
  };
}

function getProvider(provider) {
  const selected = (provider || config.defaultProvider || "osm").toLowerCase();

  if (selected === "google") {
    if (!config.googleMapsApiKey) {
      throw new Error("Missing GOOGLE_MAPS_API_KEY in environment");
    }
    return {
      provider: "google",
      geocode: geocodeLocation,
      nearby: nearbySearch,
      details: placeDetails
    };
  }

  return {
    provider: "osm",
    geocode: geocodeLocationOsm,
    nearby: nearbySearchOsm,
    details: placeDetailsOsm
  };
}

function scheduleNextRun() {
  if (!schedulerState.enabled || !schedulerState.intervalMinutes) {
    schedulerState.nextRunAt = null;
    return;
  }
  const next = new Date(Date.now() + schedulerState.intervalMinutes * 60 * 1000);
  schedulerState.nextRunAt = next.toISOString();
}

export async function startCrawl({ query, location, depth = 2, radiusMeters = 1500, provider }) {
  if (runState.active) {
    throw new Error("A crawl is already running");
  }

  const connector = getProvider(provider);

  runState.active = true;
  runState.status = "running";
  runState.progress = "Resolving location";
  runState.error = "";
  runState.startedAt = new Date().toISOString();
  runState.endedAt = null;
  runState.stats = {
    scannedPoints: 0,
    fetchedPlaces: 0,
    inserted: 0,
    total: 0
  };

  try {
    const geo = await connector.geocode(location);
    const points = buildGrid(geo.bounds, Number(depth));

    const batch = [];

    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      runState.progress = `Scanning area ${i + 1} of ${points.length}`;
      runState.stats.scannedPoints = i + 1;

      if (i > 0) {
        await sleep(config.gridScanDelayMs);
      }

      const places = await connector.nearby(query, point, Number(radiusMeters));
      runState.stats.fetchedPlaces += places.length;

      for (const place of places) {
        const details = connector.provider === "google"
          ? (place.place_id ? await connector.details(place.place_id) : null)
          : await connector.details(place);
        batch.push(toVenueRecord(place, details, query, geo.formattedAddress, connector.provider));
        await sleep(config.requestDelayMs);
      }
    }

    const result = await upsertVenues(batch);
    runState.stats.inserted = result.inserted;
    runState.stats.total = result.total;
    runState.status = "completed";
    runState.progress = "Crawl finished";
    runState.endedAt = new Date().toISOString();
  } catch (error) {
    runState.status = "failed";
    runState.error = error.message || "Unknown error";
    runState.progress = "Failed";
    runState.endedAt = new Date().toISOString();
  } finally {
    runState.active = false;
    if (schedulerState.enabled) {
      scheduleNextRun();
    }
  }
}

export function startContinuousCrawl(payload, intervalMinutes = config.schedulerIntervalMinutes) {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
  }

  schedulerState.enabled = true;
  schedulerState.intervalMinutes = Number(intervalMinutes);
  schedulerState.payload = payload;
  scheduleNextRun();

  schedulerTimer = setInterval(() => {
    if (runState.active) {
      return;
    }
    startCrawl(payload).catch(() => {
      // Errors are reflected in runState.
    });
    scheduleNextRun();
  }, schedulerState.intervalMinutes * 60 * 1000);
}

export function stopContinuousCrawl() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }

  schedulerState.enabled = false;
  schedulerState.nextRunAt = null;
  schedulerState.payload = null;
}
