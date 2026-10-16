const BASE = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary";

const nullableNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export const FEEDS = {
  all_day: "Past 24 hours",
  all_week: "Past 7 days",
  all_month: "Past 30 days",
  significant_month: "Significant, past 30 days",
};

export async function fetchQuakes(feed, signal) {
  const res = await fetch(`${BASE}/${feed}.geojson`, { signal, cache: "no-store" });
  if (!res.ok) throw new Error(`USGS returned ${res.status} ${res.statusText}`);

  const json = await res.json();
  if (!json || !Array.isArray(json.features)) throw new Error("Unexpected response shape from USGS");

  const quakes = [];
  for (const f of json.features) {
    const c = f.geometry && f.geometry.coordinates;
    if (!c || c.length < 2) continue;

    const lon = Number(c[0]);
    const lat = Number(c[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const p = f.properties || {};
    quakes.push({
      id: f.id,
      lat,
      lon,
      depth: Number.isFinite(Number(c[2])) ? Number(c[2]) : null,
      mag: Number.isFinite(Number(p.mag)) ? Number(p.mag) : 0,
      place: p.place || "Unknown location",
      time: Number(p.time) || 0,
      tsunami: p.tsunami === 1,
      url: p.url || null,
      felt: nullableNumber(p.felt),
      cdi: nullableNumber(p.cdi),
      mmi: nullableNumber(p.mmi),
      detail: typeof p.detail === "string" && p.detail ? p.detail : null,
      // Solution quality as USGS publishes it in the feed. The detail endpoint
      // adds depth type and uncertainties, but these arrive for free.
      magType: typeof p.magType === "string" && p.magType ? p.magType : null,
      status: p.status === "reviewed" || p.status === "automatic" ? p.status : null,
      stations: nullableNumber(p.nst),
      gap: nullableNumber(p.gap),
      rms: nullableNumber(p.rms),
      nearestStationDeg: nullableNumber(p.dmin),
    });
  }

  quakes.sort((a, b) => a.mag - b.mag);
  return { quakes, generated: Number(json.metadata && json.metadata.generated) || Date.now() };
}

export function relativeTime(ms) {
  const diff = Date.now() - ms;
  if (!Number.isFinite(diff) || diff < 0) return "just now";
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
