export const INTENSITY_STOPS = Object.freeze([
  { value: 1, color: 0x79a9bd, label: "I–II · weak" },
  { value: 3, color: 0x55c6b7, label: "III–IV · light" },
  { value: 5, color: 0xe0bf68, label: "V–VI · moderate" },
  { value: 7, color: 0xe18462, label: "VII–VIII · severe" },
  { value: 9, color: 0xc65b70, label: "IX+ · violent" },
]);

export const INTENSITY_SOURCES = Object.freeze({
  cdi: Object.freeze({
    color: 0x53d6c5,
    label: "Community reports (CDI)",
    detail: "Observed shaking reported by people to USGS.",
  }),
  mmi: Object.freeze({
    color: 0x8e82d8,
    label: "ShakeMap model (MMI)",
    detail: "Modeled peak shaking from the USGS ShakeMap.",
  }),
  estimate: Object.freeze({
    color: 0xd4b36a,
    label: "Terra estimate",
    detail: "Conservative magnitude-and-depth fallback; not an observation.",
  }),
});

const finite = (value) => Number.isFinite(value) ? value : null;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Returns the best available peak intensity with transparent source precedence:
 * observed community CDI, then modeled ShakeMap MMI, then Terra's estimate.
 */
export function resolveIntensity(quake) {
  const cdi = finite(quake?.cdi);
  if (cdi !== null) return { value: clamp(cdi, 1, 10), source: "cdi", estimated: false };

  const mmi = finite(quake?.mmi);
  if (mmi !== null) return { value: clamp(mmi, 1, 10), source: "mmi", estimated: false };

  const mag = finite(quake?.mag) ?? 0;
  const depth = Math.max(0, finite(quake?.depth) ?? 35);
  // Deliberately conservative epicentral proxy. It communicates likely peak
  // shaking when USGS has no intensity product; it is not a ground-motion model.
  const value = clamp(1.45 * mag - 0.007 * depth - 1.2, 1, 9.5);
  return { value: Math.round(value * 10) / 10, source: "estimate", estimated: true };
}

export function intensityStop(value) {
  let stop = INTENSITY_STOPS[0];
  for (const candidate of INTENSITY_STOPS) {
    if (value >= candidate.value) stop = candidate;
  }
  return stop;
}

export function intensityColor(value) {
  return intensityStop(Number.isFinite(value) ? value : 1).color;
}

export function intensityLabel(value) {
  return intensityStop(Number.isFinite(value) ? value : 1).label;
}

export function intensitySource(source) {
  return INTENSITY_SOURCES[source] || INTENSITY_SOURCES.estimate;
}

/** Approximate radius where shaking may be perceptible, capped for legibility. */
export function feltRadiusKm(quake) {
  const { value } = resolveIntensity(quake);
  const radius = 12 * Math.pow(10, (value - 2.5) / 3);
  return Math.round(clamp(radius, 8, 850));
}
