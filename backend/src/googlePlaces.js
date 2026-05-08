import { config } from "./config.js";

let fetchFn;

async function getFetch() {
  if (fetchFn) {
    return fetchFn;
  }

  if (typeof globalThis.fetch === "function") {
    fetchFn = globalThis.fetch.bind(globalThis);
    return fetchFn;
  }

  const mod = await import("node-fetch");
  fetchFn = mod.default;
  return fetchFn;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function requestJson(url) {
  const fetchImpl = await getFetch();
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`Google API HTTP ${response.status}`);
  }
  return response.json();
}

export async function geocodeLocation(locationText) {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", locationText);
  url.searchParams.set("key", config.googleMapsApiKey);

  const data = await requestJson(url.toString());
  if (data.status !== "OK" || !data.results?.length) {
    throw new Error(`Geocode failed: ${data.status}`);
  }

  const result = data.results[0];
  const viewport = result.geometry?.viewport;

  return {
    formattedAddress: result.formatted_address,
    bounds: {
      north: viewport?.northeast?.lat,
      east: viewport?.northeast?.lng,
      south: viewport?.southwest?.lat,
      west: viewport?.southwest?.lng
    }
  };
}

export async function nearbySearch(query, point, radiusMeters = 1500) {
  let nextPageToken = "";
  const allResults = [];

  do {
    const url = new URL("https://maps.googleapis.com/maps/api/place/nearbysearch/json");
    url.searchParams.set("key", config.googleMapsApiKey);
    url.searchParams.set("location", `${point.lat},${point.lng}`);
    url.searchParams.set("radius", String(radiusMeters));

    if (query) {
      url.searchParams.set("keyword", query);
    }

    if (nextPageToken) {
      url.searchParams.set("pagetoken", nextPageToken);
    }

    const data = await requestJson(url.toString());

    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      break;
    }

    if (Array.isArray(data.results)) {
      allResults.push(...data.results);
    }

    nextPageToken = data.next_page_token || "";
    if (nextPageToken) {
      await sleep(1800);
    }
  } while (nextPageToken);

  return allResults;
}

export async function placeDetails(placeId) {
  const url = new URL("https://maps.googleapis.com/maps/api/place/details/json");
  url.searchParams.set("key", config.googleMapsApiKey);
  url.searchParams.set("place_id", placeId);
  url.searchParams.set(
    "fields",
    "name,formatted_address,formatted_phone_number,website,opening_hours,price_level"
  );

  const data = await requestJson(url.toString());
  if (data.status !== "OK") {
    return null;
  }

  return data.result;
}
