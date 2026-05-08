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

async function requestJson(url, options = {}, retries = 5, retryDelayMs = 4000) {
  const fetchImpl = await getFetch();

  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetchImpl(url, options);
      
      if (response.status === 429) {
        if (attempt < retries - 1) {
          const backoffDelay = retryDelayMs * (2 ** attempt);
          console.warn(`OSM API Rate Limited (429). Retrying in ${backoffDelay}ms... (attempt ${attempt + 1}/${retries})`);
          await sleep(backoffDelay);
          continue;
        }
        throw new Error(`OSM API HTTP 429 (rate limited after ${retries} retries)`);
      }

      if (!response.ok) {
        throw new Error(`OSM API HTTP ${response.status}`);
      }

      return response.json();
    } catch (error) {
      if (attempt === retries - 1) {
        throw error;
      }
      const backoffDelay = retryDelayMs * (2 ** attempt);
      console.warn(`OSM API request failed: ${error.message}. Retrying in ${backoffDelay}ms...`);
      await sleep(backoffDelay);
    }
  }
}

export async function geocodeLocationOsm(locationText) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", locationText);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");

  const data = await requestJson(url.toString(), {
    headers: {
      "User-Agent": "venue-crawler/0.1 (local development)",
      "Accept-Language": "en"
    }
  });

  if (!Array.isArray(data) || !data.length) {
    throw new Error("OSM geocode returned no results");
  }

  const item = data[0];
  const bbox = item.boundingbox || [];
  const south = Number(bbox[0]);
  const north = Number(bbox[1]);
  const west = Number(bbox[2]);
  const east = Number(bbox[3]);

  return {
    formattedAddress: item.display_name || locationText,
    bounds: { north, east, south, west }
  };
}

function overpassQuery(point, radiusMeters) {
  return `
[out:json][timeout:25];
(
  node(around:${radiusMeters},${point.lat},${point.lng})[name];
  way(around:${radiusMeters},${point.lat},${point.lng})[name];
  relation(around:${radiusMeters},${point.lat},${point.lng})[name];
);
out center tags;
`;
}

function normalizeResult(element) {
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  return {
    id: `${element.type}:${element.id}`,
    name: element.tags?.name || "",
    vicinity: [element.tags?.addr_street, element.tags?.addr_city].filter(Boolean).join(", "),
    website: element.tags?.website || "",
    phone: element.tags?.phone || element.tags?.["contact:phone"] || "",
    openingHours: element.tags?.opening_hours || "",
    lat,
    lng
  };
}

export async function nearbySearchOsm(query, point, radiusMeters = 1500) {
  const url = "https://overpass-api.de/api/interpreter";
  const body = overpassQuery(point, radiusMeters);

  const data = await requestJson(url, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain",
      "User-Agent": "venue-crawler/0.1 (local development)"
    },
    body
  });

  const all = Array.isArray(data.elements) ? data.elements.map(normalizeResult) : [];
  if (!query) {
    return all;
  }

  const q = query.trim().toLowerCase();
  return all.filter((item) => {
    const haystack = `${item.name} ${item.vicinity}`.toLowerCase();
    return haystack.includes(q);
  });
}

export async function placeDetailsOsm(place) {
  return {
    name: place.name,
    formatted_address: place.vicinity,
    formatted_phone_number: place.phone,
    website: place.website,
    opening_hours: {
      weekday_text: place.openingHours ? [place.openingHours] : []
    }
  };
}
