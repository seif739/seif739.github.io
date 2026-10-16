const CATALOG = "https://earthquake.usgs.gov/fdsnws/event/1/query";
const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
const CACHE_TTL = 30 * 60 * 1000;
const cache = new Map();
const exposureCache = new Map();
const detailCache = new Map();

/**
 * One request per event, shared by every consumer of the detail document.
 * The promise itself is cached so a card opening and a story chapter starting
 * in the same frame do not each hit USGS.
 */
function loadEventDetail(quake, signal) {
  if (!quake?.detail) return Promise.resolve(null);
  const cached = detailCache.get(quake.id);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL) return cached.promise;

  const promise = fetch(quake.detail, {
    signal,
    headers: { Accept: "application/geo+json, application/json" },
  }).then((response) => {
    if (!response.ok) throw new Error(`USGS detail returned ${response.status}`);
    return response.json();
  }).catch((error) => {
    detailCache.delete(quake.id);
    throw error;
  });
  detailCache.set(quake.id, { savedAt: Date.now(), promise });
  return promise;
}

const number = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * How well the location and magnitude are actually constrained, read from the
 * event's origin product. `depth-type` is the authoritative answer to why so
 * many epicentres sit at exactly 10 km: "operator assigned" means an analyst
 * fixed the depth because the arrivals could not resolve it.
 */
export async function fetchSolutionQuality(quake, { signal } = {}) {
  const detail = await loadEventDetail(quake, signal);
  const origin = detail?.properties?.products?.origin?.[0]?.properties;
  if (!origin) return null;

  const depthType = typeof origin["depth-type"] === "string" ? origin["depth-type"] : null;
  const reviewStatus = origin["review-status"] === "reviewed" || origin["review-status"] === "automatic"
    ? origin["review-status"]
    : null;
  return {
    depthError: number(origin["vertical-error"]),
    depthFixed: depthType === "operator assigned",
    depthType,
    gap: number(origin["azimuthal-gap"]),
    horizontalError: number(origin["horizontal-error"]),
    magError: number(origin["magnitude-error"]),
    magStations: number(origin["magnitude-num-stations-used"]),
    magType: typeof origin["magnitude-type"] === "string" ? origin["magnitude-type"] : null,
    nearestStationDeg: number(origin["minimum-distance"]),
    phases: number(origin["num-phases-used"]),
    reviewStatus,
    source: typeof origin["origin-source"] === "string" ? origin["origin-source"].toUpperCase() : null,
    stations: number(origin["num-stations-used"]),
  };
}

function parseFeature(feature) {
  const coordinates = feature?.geometry?.coordinates;
  const properties = feature?.properties || {};
  if (!coordinates || coordinates.length < 2) return null;
  const lon = Number(coordinates[0]);
  const lat = Number(coordinates[1]);
  const mag = Number(properties.mag);
  const time = Number(properties.time);
  if (![lat, lon, mag, time].every(Number.isFinite)) return null;
  return {
    id: feature.id,
    lat,
    lon,
    mag,
    time,
    place: properties.place || "Unknown region",
  };
}

function cacheKey({ lat, lon, radiusKm, minMagnitude, endTime }) {
  const day = new Date(endTime).toISOString().slice(0, 10);
  return [
    lat.toFixed(1),
    lon.toFixed(1),
    Math.round(radiusKm),
    minMagnitude.toFixed(1),
    day,
  ].join(":");
}

/**
 * A bounded, one-off catalog query for historical context. Live updates keep
 * using the pre-generated USGS feeds; this endpoint is only used when a story
 * chapter needs a preceding-year comparison.
 */
export async function fetchRegionalHistory(quake, {
  radiusKm = 500,
  minMagnitude = 2.5,
  days = 365,
  signal,
} = {}) {
  const endTime = Math.max(0, Number(quake?.time) - 1);
  const options = {
    lat: Number(quake?.lat),
    lon: Number(quake?.lon),
    radiusKm,
    minMagnitude,
    endTime,
  };
  if (![options.lat, options.lon, endTime].every(Number.isFinite)) {
    throw new Error("Historical comparison needs a valid epicentre and time");
  }

  const key = cacheKey(options);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL) return cached.events;

  const params = new URLSearchParams({
    format: "geojson",
    latitude: String(options.lat),
    longitude: String(options.lon),
    maxradiuskm: String(radiusKm),
    starttime: new Date(endTime - Math.min(days, 365) / 365 * YEAR_MS).toISOString(),
    endtime: new Date(endTime).toISOString(),
    minmagnitude: String(minMagnitude),
    orderby: "magnitude",
    limit: "20000",
  });
  const response = await fetch(`${CATALOG}?${params}`, {
    signal,
    headers: { Accept: "application/geo+json, application/json" },
  });
  if (!response.ok) throw new Error(`USGS catalog returned ${response.status}`);
  const payload = await response.json();
  const events = Array.isArray(payload?.features)
    ? payload.features.map(parseFeature).filter(Boolean)
    : [];
  cache.set(key, { savedAt: Date.now(), events });
  return events;
}

export function compareWithHistory(quake, events, {
  radiusKm = 500,
  minMagnitude = 2.5,
} = {}) {
  const sorted = [...events].sort((a, b) => b.mag - a.mag);
  const stronger = sorted.filter((event) => event.mag > quake.mag).length;
  const rank = stronger + 1;
  const total = sorted.length + 1;
  const weaker = sorted.filter((event) => event.mag < quake.mag).length;
  const percentile = sorted.length
    ? Math.max(0, Math.min(100, Math.round((weaker / sorted.length) * 100)))
    : 0;
  const strongest = sorted[0] || null;

  let label;
  let detail;
  if (!sorted.length) {
    label = "No similar nearby earthquakes";
    detail = `USGS found no earlier earthquakes of magnitude ${minMagnitude.toFixed(1)} or larger within ${radiusKm} km during the previous year.`;
  } else if (rank === 1) {
    label = "One of the strongest nearby this year";
    detail = `Compared with ${sorted.length.toLocaleString()} earlier earthquakes of magnitude ${minMagnitude.toFixed(1)} or larger within ${radiusKm} km.`;
  } else {
    label = `Stronger than about ${percentile} out of 100`;
    detail = `Compared with ${sorted.length.toLocaleString()} earlier earthquakes of magnitude ${minMagnitude.toFixed(1)} or larger within ${radiusKm} km during the previous year.`;
  }

  return {
    count: sorted.length,
    detail,
    label,
    minMagnitude,
    percentile,
    radiusKm,
    rank,
    strongest,
    total,
  };
}

/**
 * Reads authoritative population exposure from an event's USGS PAGER product.
 * PAGER combines ShakeMap intensity with LandScan population; many smaller
 * earthquakes do not receive this product, which is reported as unavailable
 * rather than replaced by a home-grown estimate.
 */
export async function fetchPagerExposure(quake, { signal } = {}) {
  if (!quake?.detail) return null;
  const cached = exposureCache.get(quake.id);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL) return cached.value;

  const detail = await loadEventDetail(quake, signal);
  const pager = detail?.properties?.products?.losspager?.[0];
  const exposureEntry = pager && Object.entries(pager.contents || {})
    .find(([path]) => path.endsWith("exposures.json"));
  if (!exposureEntry?.[1]?.url) {
    exposureCache.set(quake.id, { savedAt: Date.now(), value: null });
    return null;
  }

  const exposureResponse = await fetch(exposureEntry[1].url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!exposureResponse.ok) throw new Error(`USGS PAGER returned ${exposureResponse.status}`);
  const payload = await exposureResponse.json();
  const population = payload?.population_exposure;
  const intensities = population?.mmi;
  const counts = population?.aggregated_exposure;
  if (!Array.isArray(intensities) || !Array.isArray(counts)) return null;

  const sumAtLeast = (minimum) => counts.reduce(
    (sum, count, index) =>
      Number(intensities[index]) >= minimum && Number.isFinite(Number(count))
        ? sum + Number(count)
        : sum,
    0
  );
  const value = {
    felt: Math.round(sumAtLeast(3)),
    moderate: Math.round(sumAtLeast(5)),
    source: "USGS PAGER / LandScan",
  };
  exposureCache.set(quake.id, { savedAt: Date.now(), value });
  return value;
}
