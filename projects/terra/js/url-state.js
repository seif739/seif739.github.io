export const DEFAULT_URL_STATE = Object.freeze({
  feed: "all_day",
  minMagnitude: -10,
  depth: "all",
  tsunamiOnly: false,
  colorMode: "magnitude",
  plates: true,
  sunlight: true,
  sequences: true,
  felt: false,
  timeline: 1,
  country: null,
  event: null,
  compare: null,
});

const FEEDS = new Set(["all_day", "all_week", "all_month", "significant_month"]);
const DEPTHS = new Set(["all", "shallow", "intermediate", "deep"]);
const MAGNITUDES = new Set([-10, 2.5, 4.5, 6]);

const booleanParam = (params, key, fallback) => {
  if (!params.has(key)) return fallback;
  const value = params.get(key);
  if (value === "1") return true;
  if (value === "0") return false;
  return fallback;
};

export function readUrlState(url = window.location.href) {
  const params = new URL(url).searchParams;
  const feed = params.get("feed");
  const magnitude = Number(params.get("mag"));
  const depth = params.get("depth");
  const color = params.get("color");
  const timeline = params.has("t") ? Number(params.get("t")) : Number.NaN;
  const country = params.get("country")?.toUpperCase();
  const event = params.get("event");
  const compare = params.get("compare");

  return {
    feed: FEEDS.has(feed) ? feed : DEFAULT_URL_STATE.feed,
    minMagnitude: MAGNITUDES.has(magnitude) ? magnitude : DEFAULT_URL_STATE.minMagnitude,
    depth: DEPTHS.has(depth) ? depth : DEFAULT_URL_STATE.depth,
    tsunamiOnly: booleanParam(params, "tsunami", DEFAULT_URL_STATE.tsunamiOnly),
    colorMode: color === "depth" ? "depth" : DEFAULT_URL_STATE.colorMode,
    plates: booleanParam(params, "plates", DEFAULT_URL_STATE.plates),
    sunlight: booleanParam(params, "sun", DEFAULT_URL_STATE.sunlight),
    sequences: booleanParam(params, "sequences", DEFAULT_URL_STATE.sequences),
    felt: booleanParam(params, "felt", DEFAULT_URL_STATE.felt),
    timeline: Number.isFinite(timeline) ? Math.min(1, Math.max(0, timeline)) : DEFAULT_URL_STATE.timeline,
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    event: event && event.length <= 200 ? event : null,
    compare: compare && compare.length <= 200 ? compare : null,
  };
}

export function urlForState(state, base = window.location.href) {
  const merged = { ...DEFAULT_URL_STATE, ...state };
  const url = new URL(base);
  const params = new URLSearchParams();

  if (merged.feed !== DEFAULT_URL_STATE.feed) params.set("feed", merged.feed);
  if (merged.minMagnitude !== DEFAULT_URL_STATE.minMagnitude) params.set("mag", String(merged.minMagnitude));
  if (merged.depth !== DEFAULT_URL_STATE.depth) params.set("depth", merged.depth);
  if (merged.tsunamiOnly) params.set("tsunami", "1");
  if (merged.colorMode !== DEFAULT_URL_STATE.colorMode) params.set("color", merged.colorMode);
  if (!merged.plates) params.set("plates", "0");
  if (!merged.sunlight) params.set("sun", "0");
  if (!merged.sequences) params.set("sequences", "0");
  if (merged.felt) params.set("felt", "1");
  if (merged.timeline < 0.9995) params.set("t", merged.timeline.toFixed(3).replace(/0+$/, "").replace(/\.$/, ""));
  if (merged.country) params.set("country", merged.country);
  if (merged.event) params.set("event", merged.event);
  if (merged.compare) params.set("compare", merged.compare);

  url.search = params.toString();
  return url;
}

export function writeUrlState(state, mode = "replace") {
  const url = urlForState(state);
  const method = mode === "push" ? "pushState" : "replaceState";
  window.history[method]({ terra: true }, "", url);
  return url;
}
