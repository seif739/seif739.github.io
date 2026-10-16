/**
 * Story mode: an automated tour of the strongest events in the current feed.
 * Each chapter flies the camera to an epicentre and narrates what the numbers
 * actually mean, so the globe reads as reportage rather than a dot plot.
 */

import { relativeTime } from "./quakes.js";
import { daylightPhase, localSolarTime } from "./sun.js";
import { intensityLabel, resolveIntensity } from "./intensity.js";
import { formatDepth } from "./compare.js?v=20260917-refresh1";

const FLIGHT = 2.6;
/** A slower reading pace: 2.6 seconds of travel, then 12.4 seconds to read. */
const DWELL = 12.4;
const CHAPTER = FLIGHT + DWELL;
const MAX_CHAPTERS = 6;
/** Two epicentres closer than this are the same story, so only the larger runs. */
const DEDUPE_KM = 600;
const EARTH_RADIUS_KM = 6371;
/** Rate the held shot creeps inward during the dwell, per second. */
const DOLLY = 0.012;

/** Fixed HUD surfaces that must never end up on top of the subject. */
const HUD_SELECTORS = ".brand, .toolbar, .readout, .country-focus, .hud-panel, .story, .story-context";
/** Roughly the on-screen radius of the beacon at its widest. */
const CLEARANCE = 72;
/** Fractions of the viewport the subject may occupy, best first. Centre is
 *  last: it is the one spot the camera can always reach, whatever the
 *  latitude, so it backstops the polar cases the geometry cannot frame. */
const ROWS = [0.36, 0.3, 0.43, 0.24, 0.5];
const COLUMN_SWING = 0.16;

const ORDINALS = ["Strongest", "Second strongest", "Third strongest", "Fourth strongest", "Fifth strongest", "Sixth strongest"];

function greatCircleKm(a, b) {
  const dot = Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())));
  return Math.acos(dot) * EARTH_RADIUS_KM;
}

/** Pick the headline events, skipping aftershocks that retell the same story. */
export function selectChapters(quakes) {
  const ranked = [...quakes].filter((q) => q.vec && Number.isFinite(q.mag)).sort((a, b) => b.mag - a.mag);
  const picked = [];
  for (const quake of ranked) {
    if (picked.length >= MAX_CHAPTERS) break;
    if (picked.some((other) => greatCircleKm(quake.vec, other.vec) < DEDUPE_KM)) continue;
    picked.push(quake);
  }
  return picked;
}

function depthPhrase(depth, quality) {
  if (!Number.isFinite(depth)) return "Its depth has not been confirmed yet.";
  const shown = formatDepth(depth);
  if (quality?.depthFixed) {
    return `The recordings could not determine its depth, so USGS used ${shown} as a standard estimate rather than a measured value.`;
  }
  if (depth < 70) return `It began ${shown} below ground. That is shallow, so less energy was lost before reaching the surface.`;
  if (depth < 300) return `It began ${shown} below ground. Its depth may reduce the shaking felt at the surface.`;
  return `It began ${shown} below ground. Very deep earthquakes usually feel weaker at the surface.`;
}

function formatPopulation(value) {
  if (!Number.isFinite(value)) return "Not modeled";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M people`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K people`;
  return `${value.toLocaleString()} ${value === 1 ? "person" : "people"}`;
}

function plainIntensitySource(intensity) {
  if (intensity.source === "cdi") return "Based on reports sent to USGS by people who felt the earthquake.";
  if (intensity.source === "mmi") return "Based on the USGS map of estimated ground shaking.";
  return "A rough Terra estimate because USGS has not published a shaking map for this event.";
}

function narrate(quake, index, context = {}) {
  const sentences = [];
  const rank = ORDINALS[index] || `Number ${index + 1}`;
  sentences.push(`${rank} earthquake in the selected time range.`);
  if (context.country) {
    sentences.push(`${context.country.relation === "inside" ? "It happened in" : "It happened near"} ${context.country.name}, ${relativeTime(quake.time)}.`);
  } else {
    sentences.push(`It happened ${relativeTime(quake.time)}.`);
  }
  sentences.push(
    `The local time was about ${localSolarTime(quake.lon, quake.time)}, ${daylightPhase(quake.lat, quake.lon, quake.time)}.`
  );
  sentences.push(depthPhrase(quake.depth, context.quality));
  sentences.push(quake.tsunami
    ? "USGS marked it for tsunami review."
    : "USGS did not mark it for tsunami review.");
  if ((context.quality?.reviewStatus || quake.status) === "automatic") {
    sentences.push("This is still an automatic solution, so USGS may revise the numbers.");
  }

  return sentences.join(" ");
}

export class StoryMode {
  constructor({ globe, dom, getChapterContext, onChapter, onExit, reducedMotion = false }) {
    this.globe = globe;
    this.dom = dom;
    this.getChapterContext = getChapterContext;
    this.onChapter = onChapter;
    this.onExit = onExit;
    this.reducedMotion = reducedMotion;
    this.chapters = [];
    this.index = -1;
    this.elapsed = 0;
    this.active = false;
    this.contextToken = 0;
    this.transitionFrom = null;
  }

  start(quakes) {
    const chapters = selectChapters(quakes);
    if (!chapters.length) return false;
    this.chapters = chapters;
    this.index = -1;
    this.transitionFrom = null;
    this.active = true;
    document.body.classList.add("is-story");
    this.dom.panel.hidden = false;
    this.dom.contextPanel.hidden = false;
    this.dom.contextPanel.open = false;
    this.dom.toggle.setAttribute("aria-pressed", "true");
    this.next();
    return true;
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.contextToken += 1;
    this.chapters = [];
    this.index = -1;
    document.body.classList.remove("is-story");
    this.dom.panel.classList.remove("is-travelling");
    this.dom.panel.hidden = true;
    this.dom.contextPanel.hidden = true;
    this.dom.toggle.setAttribute("aria-pressed", "false");
    this.globe.clearFocus();
    this.globe.controls.autoRotate = true;
    this.onExit?.();
  }

  next() {
    if (!this.active) return;
    const previous = this.transitionFrom || this.chapters[this.index] || null;
    this.transitionFrom = null;
    this.index += 1;
    if (this.index >= this.chapters.length) {
      this.stop();
      return;
    }
    this.elapsed = 0;
    const quake = this.chapters[this.index];
    const cameraOptions = {
      distanceScale: 0.62,
      duration: FLIGHT * 1000,
      fov: 34,
      framing: this.#framingCandidates(),
      dolly: DOLLY,
      reducedMotion: this.reducedMotion,
    };
    if (previous) {
      this.globe.journeyTo(previous, quake, cameraOptions);
    } else {
      this.globe.setSoloFocus(quake);
      this.globe.focusOn(quake, cameraOptions);
    }
    this.#render(quake);
    this.#loadContext(quake);
    this.onChapter?.(quake);
  }

  previous() {
    if (!this.active || this.index <= 0) return;
    this.transitionFrom = this.chapters[this.index];
    this.index -= 2;
    this.next();
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;
    const progress = Math.min(1, this.elapsed / CHAPTER);
    this.dom.progress.style.transform = `scaleX(${progress})`;
    if (this.elapsed >= FLIGHT) this.dom.panel.classList.remove("is-travelling");
    if (this.elapsed >= CHAPTER) this.next();
  }

  /**
   * Spots on screen the epicentre could sit, best first, in normalised device
   * coordinates. The camera used to alternate a fixed tilt, which parked every
   * other chapter's subject underneath this very panel, so targets now come
   * from the space the HUD actually leaves clear. The globe takes the first one
   * its geometry can reach.
   */
  #framingCandidates() {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;

    const blockers = [];
    for (const element of document.querySelectorAll(HUD_SELECTORS)) {
      if (element.hidden) continue;
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (Number(style.opacity) < 0.05) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) blockers.push(rect);
    }

    const clear = (x, y) =>
      blockers.every(
        (rect) =>
          x < rect.left - CLEARANCE ||
          x > rect.right + CLEARANCE ||
          y < rect.top - CLEARANCE ||
          y > rect.bottom + CLEARANCE
      );

    // Lead left, then right, so consecutive chapters are not the same shot.
    const lead = this.index % 2 === 0 ? -1 : 1;
    const columns = [0.5 + lead * COLUMN_SWING, 0.5 - lead * COLUMN_SWING, 0.5];
    const candidates = [];
    for (const row of ROWS) {
      for (const column of columns) {
        if (clear(column * width, row * height)) {
          candidates.push({ x: column * 2 - 1, y: 1 - row * 2 });
        }
      }
    }
    // Nothing is fully clear on a short viewport; the upper middle is still the
    // least crowded place to put it.
    if (!candidates.length) candidates.push({ x: 0, y: 0.24 });
    return candidates;
  }

  #render(quake) {
    const intensity = resolveIntensity(quake);
    const { dom } = this;
    dom.count.textContent = `${String(this.index + 1).padStart(2, "0")} / ${String(this.chapters.length).padStart(2, "0")}`;
    dom.previous.disabled = this.index === 0;
    dom.mag.textContent = quake.mag.toFixed(1);
    dom.place.textContent = quake.place || "Unknown region";
    dom.narrative.textContent = narrate(quake, this.index);
    dom.depth.textContent = Number.isFinite(quake.depth) ? formatDepth(quake.depth) : "Unknown";
    dom.coords.textContent = `${quake.lat.toFixed(2)}°, ${quake.lon.toFixed(2)}°`;
    dom.boundary.textContent = "";
    dom.tsunami.textContent = quake.tsunami ? "Yes" : "No";
    const intensityWord = intensityLabel(intensity.value).split("·").pop().trim();
    dom.intensityValue.textContent = `${intensityWord.charAt(0).toUpperCase()}${intensityWord.slice(1)}`;
    dom.intensitySource.textContent = plainIntensitySource(intensity);
    dom.intensityMarker.style.setProperty("--intensity-position", `${Math.max(4, Math.min(96, intensity.value * 10))}%`);
    dom.historyLabel.textContent = "Loading comparison";
    dom.historyDetail.textContent = "Comparing earthquakes of magnitude 2.5 or larger within 500 km during the previous year.";
    dom.historyTrack.style.setProperty("--history-scale", "0");
    dom.exposureLabel.textContent = "Checking USGS";
    dom.exposureDetail.textContent = "USGS does not publish a population estimate for every earthquake.";
    dom.region.textContent = quake.place || "Unknown region";
    dom.panel.classList.toggle("is-travelling", this.index > 0 && !this.reducedMotion);
    dom.link.href = quake.url || "#";
    dom.progress.style.transform = "scaleX(0)";
  }

  async #loadContext(quake) {
    const token = ++this.contextToken;
    try {
      const context = await this.getChapterContext?.(quake);
      if (!this.active || token !== this.contextToken || this.chapters[this.index]?.id !== quake.id) return;
      this.dom.narrative.textContent = narrate(quake, this.index, context);
      if (context?.quality?.depthFixed && Number.isFinite(quake.depth)) {
        this.dom.depth.textContent = `${formatDepth(quake.depth)} estimate`;
      }
      this.dom.region.textContent = context?.country
        ? `${context.country.relation === "inside" ? "Within" : "Near"} ${context.country.name}`
        : quake.place || "Open ocean";
      if (context?.comparison) {
        this.dom.historyLabel.textContent = context.comparison.label;
        this.dom.historyDetail.textContent = context.comparison.detail;
        this.dom.historyTrack.style.setProperty(
          "--history-scale",
          String(context.comparison.percentile / 100)
        );
      } else {
        this.dom.historyLabel.textContent = "Comparison unavailable";
        this.dom.historyDetail.textContent = "USGS history could not be loaded. The live earthquake information is still available.";
      }
      if (context?.exposure) {
        this.dom.exposureLabel.textContent = `${formatPopulation(context.exposure.felt)} may have felt it`;
        this.dom.exposureDetail.textContent = context.exposure.moderate > 0
          ? `About ${formatPopulation(context.exposure.moderate)} may have felt moderate or stronger shaking. This is a USGS estimate, not a report of damage.`
          : "This is a USGS population estimate, not a report of injuries or damage.";
      } else {
        this.dom.exposureLabel.textContent = "No official estimate";
        this.dom.exposureDetail.textContent = "USGS has not published a population exposure estimate for this earthquake.";
      }
    } catch {
      if (!this.active || token !== this.contextToken) return;
      this.dom.historyLabel.textContent = "Comparison unavailable";
      this.dom.historyDetail.textContent = "USGS history could not be loaded. The live earthquake information is still available.";
      this.dom.exposureLabel.textContent = "Estimate unavailable";
      this.dom.exposureDetail.textContent = "USGS population information could not be loaded.";
    }
  }
}
