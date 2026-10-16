import { Globe, MAG_STOPS, DEPTH_STOPS, magColor, depthColor } from "./globe.js?v=20260916-name2";
import { CinematicIntro } from "./intro.js";
import { StoryMode } from "./story.js?v=20260917-refresh1";
import { FEEDS, fetchQuakes, relativeTime } from "./quakes.js?v=20260917-quality1";
import { localSolarTime, subsolarPoint } from "./sun.js";
import { COUNTRIES, searchCountries } from "./countries.js";
import { clusterQuakes } from "./clusters.js";
import { Sonifier } from "./audio.js";
import { readUrlState, urlForState, writeUrlState } from "./url-state.js?v=20260915-compare1";
import { intensityLabel, intensitySource, resolveIntensity } from "./intensity.js";
import { countrySeismicStats, distanceKm, pointInCountry } from "./geo.js";
import {
  compareWithHistory,
  fetchPagerExposure,
  fetchRegionalHistory,
  fetchSolutionQuality,
} from "./history.js?v=20260917-quality1";
import { compareEvents, formatDepth, shortPlace } from "./compare.js?v=20260917-refresh1";

const REFRESH_MS = 120_000;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const dom = {
  canvas: document.getElementById("stage"),
  boot: document.getElementById("boot"),
  bootLabel: document.getElementById("bootLabel"),
  bootProgress: document.getElementById("bootProgress"),
  bootPercent: document.getElementById("bootPercent"),
  ranges: document.getElementById("ranges"),
  feedLabel: document.getElementById("feedLabel"),
  telemetryRefresh: document.getElementById("telemetryRefresh"),
  telemetryRefreshTip: document.getElementById("telemetryRefreshTip"),
  telemetryRefreshStatus: document.getElementById("telemetryRefreshStatus"),
  layersToggle: document.getElementById("layersToggle"),
  layersPanel: document.getElementById("layersPanel"),
  layersClose: document.getElementById("layersClose"),
  layerBadge: document.getElementById("layerBadge"),
  colorModes: document.getElementById("colorModes"),
  plateToggle: document.getElementById("plateToggle"),
  sunToggle: document.getElementById("sunToggle"),
  sequenceToggle: document.getElementById("sequenceToggle"),
  sequenceBadge: document.getElementById("sequenceBadge"),
  feltToggle: document.getElementById("feltToggle"),
  soundToggle: document.getElementById("soundToggle"),
  soundVolumeRow: document.getElementById("soundVolumeRow"),
  soundVolume: document.getElementById("soundVolume"),
  shareToggle: document.getElementById("shareToggle"),
  sharePanel: document.getElementById("sharePanel"),
  shareClose: document.getElementById("shareClose"),
  shareUrl: document.getElementById("shareUrl"),
  shareCopy: document.getElementById("shareCopy"),
  shareStatus: document.getElementById("shareStatus"),
  shareSummary: document.getElementById("shareSummary"),
  shareNative: document.getElementById("shareNative"),
  tooltip: document.getElementById("tooltip"),
  tipMag: document.getElementById("tipMag"),
  tipPlace: document.getElementById("tipPlace"),
  tipMeta: document.getElementById("tipMeta"),
  statCount: document.getElementById("statCount"),
  statMax: document.getElementById("statMax"),
  statMaxPlace: document.getElementById("statMaxPlace"),
  statLatest: document.getElementById("statLatest"),
  statLatestPlace: document.getElementById("statLatestPlace"),
  legend: document.getElementById("legend"),
  legendLabel: document.getElementById("legendLabel"),
  eventCard: document.getElementById("eventCard"),
  eventClose: document.getElementById("eventClose"),
  eventMagnitude: document.getElementById("eventMagnitude"),
  eventPlace: document.getElementById("eventPlace"),
  eventDepth: document.getElementById("eventDepth"),
  eventDepthCaveat: document.getElementById("eventDepthCaveat"),
  eventQuality: document.getElementById("eventQuality"),
  eventQualityStatus: document.getElementById("eventQualityStatus"),
  eventQualityStatusText: document.getElementById("eventQualityStatusText"),
  eventQualityGrid: document.getElementById("eventQualityGrid"),
  eventTime: document.getElementById("eventTime"),
  eventCoords: document.getElementById("eventCoords"),
  eventIntensity: document.getElementById("eventIntensity"),
  eventFelt: document.getElementById("eventFelt"),
  eventIntensitySource: document.getElementById("eventIntensitySource"),
  eventIntensityCaveat: document.getElementById("eventIntensityCaveat"),
  eventExposure: document.getElementById("eventExposure"),
  eventHistoryLabel: document.getElementById("eventHistoryLabel"),
  eventHistoryDetail: document.getElementById("eventHistoryDetail"),
  eventHistoryTrack: document.getElementById("eventHistoryTrack"),
  eventCompare: document.getElementById("eventCompare"),
  eventLink: document.getElementById("eventLink"),
  comparePrompt: document.getElementById("comparePrompt"),
  comparePromptPlace: document.getElementById("comparePromptPlace"),
  comparePromptHelp: document.getElementById("comparePromptHelp"),
  compareSelect: document.getElementById("compareSelect"),
  compareCancel: document.getElementById("compareCancel"),
  comparison: document.getElementById("comparison"),
  comparisonClose: document.getElementById("comparisonClose"),
  compareMagA: document.getElementById("compareMagA"),
  compareMagB: document.getElementById("compareMagB"),
  comparePlaceA: document.getElementById("comparePlaceA"),
  comparePlaceB: document.getElementById("comparePlaceB"),
  compareMetaA: document.getElementById("compareMetaA"),
  compareMetaB: document.getElementById("compareMetaB"),
  compareMagnitudeAnswer: document.getElementById("compareMagnitudeAnswer"),
  compareDepthAnswer: document.getElementById("compareDepthAnswer"),
  compareMagnitudeBarA: document.getElementById("compareMagnitudeBarA"),
  compareMagnitudeBarB: document.getElementById("compareMagnitudeBarB"),
  compareMagnitudeValueA: document.getElementById("compareMagnitudeValueA"),
  compareMagnitudeValueB: document.getElementById("compareMagnitudeValueB"),
  compareDepthBarA: document.getElementById("compareDepthBarA"),
  compareDepthBarB: document.getElementById("compareDepthBarB"),
  compareDepthValueA: document.getElementById("compareDepthValueA"),
  compareDepthValueB: document.getElementById("compareDepthValueB"),
  compareDepthAxisMid: document.getElementById("compareDepthAxisMid"),
  compareDepthAxisEnd: document.getElementById("compareDepthAxisEnd"),
  compareIntensityBarA: document.getElementById("compareIntensityBarA"),
  compareIntensityBarB: document.getElementById("compareIntensityBarB"),
  compareIntensityValueA: document.getElementById("compareIntensityValueA"),
  compareIntensityValueB: document.getElementById("compareIntensityValueB"),
  compareDistance: document.getElementById("compareDistance"),
  compareTime: document.getElementById("compareTime"),
  compareFocusA: document.getElementById("compareFocusA"),
  compareFocusB: document.getElementById("compareFocusB"),
  compareSwap: document.getElementById("compareSwap"),
  compareRestart: document.getElementById("compareRestart"),
  comparePicker: document.getElementById("comparePicker"),
  compareSelectValue: document.getElementById("compareSelectValue"),
  compareMenu: document.getElementById("compareMenu"),
  compareSearch: document.getElementById("compareSearch"),
  compareOptions: document.getElementById("compareOptions"),
  compareEmpty: document.getElementById("compareEmpty"),
  compareTagFirst: document.getElementById("compareTagFirst"),
  compareTagSecond: document.getElementById("compareTagSecond"),
  compareChartNames: document.querySelectorAll("[data-compare-name]"),
  sequenceCard: document.getElementById("sequenceCard"),
  sequenceClose: document.getElementById("sequenceClose"),
  sequenceCount: document.getElementById("sequenceCount"),
  sequencePlace: document.getElementById("sequencePlace"),
  sequenceMagnitude: document.getElementById("sequenceMagnitude"),
  sequenceRadius: document.getElementById("sequenceRadius"),
  sequenceDuration: document.getElementById("sequenceDuration"),
  sequenceFocus: document.getElementById("sequenceFocus"),
  playButton: document.getElementById("playButton"),
  liveButton: document.getElementById("liveButton"),
  timelineRange: document.getElementById("timelineRange"),
  timelineFill: document.getElementById("timelineFill"),
  timelineDate: document.getElementById("timelineDate"),
  visibleCount: document.getElementById("visibleCount"),
  liveDot: document.getElementById("liveDot"),
  statusText: document.getElementById("statusText"),
  fpsText: document.getElementById("fpsText"),
  failure: document.getElementById("failure"),
  failureTitle: document.getElementById("failureTitle"),
  failureBody: document.getElementById("failureBody"),
  retryBtn: document.getElementById("retryBtn"),
  storyToggle: document.getElementById("storyToggle"),
  storyPanel: document.getElementById("story"),
  storyContext: document.getElementById("storyContext"),
  storyCount: document.getElementById("storyCount"),
  storyMag: document.getElementById("storyMag"),
  storyPlace: document.getElementById("storyPlace"),
  storyNarrative: document.getElementById("storyNarrative"),
  storyDepth: document.getElementById("storyDepth"),
  storyCoords: document.getElementById("storyCoords"),
  storyBoundary: document.getElementById("storyBoundary"),
  storyTsunami: document.getElementById("storyTsunami"),
  storyProgress: document.getElementById("storyProgress"),
  storyLink: document.getElementById("storyLink"),
  storyPrev: document.getElementById("storyPrev"),
  storyNext: document.getElementById("storyNext"),
  storyStop: document.getElementById("storyStop"),
  filterToggle: document.getElementById("filterToggle"),
  filterPanel: document.getElementById("filterPanel"),
  filterClose: document.getElementById("filterClose"),
  filterBadge: document.getElementById("filterBadge"),
  filterCount: document.getElementById("filterCount"),
  filterSummary: document.getElementById("filterSummary"),
  filterReset: document.getElementById("filterReset"),
  placeSearch: document.getElementById("placeSearch"),
  magnitudeFilters: document.getElementById("magnitudeFilters"),
  depthFilters: document.getElementById("depthFilters"),
  tsunamiFilter: document.getElementById("tsunamiFilter"),
  filterEmpty: document.getElementById("filterEmpty"),
  emptyReset: document.getElementById("emptyReset"),
  countryResults: document.getElementById("countryResults"),
  countryFocus: document.getElementById("countryFocus"),
  countryFocusKicker: document.getElementById("countryFocusKicker"),
  countryFocusCode: document.getElementById("countryFocusCode"),
  countryFocusName: document.getElementById("countryFocusName"),
  countryFocusRegion: document.getElementById("countryFocusRegion"),
  countryFocusCoords: document.getElementById("countryFocusCoords"),
  countryFocusClose: document.getElementById("countryFocusClose"),
  countryFocusContext: document.getElementById("countryFocusContext"),
  countryInsideCount: document.getElementById("countryInsideCount"),
  countryNearbyCount: document.getElementById("countryNearbyCount"),
  countryStrongest: document.getElementById("countryStrongest"),
  countryStrongestValue: document.getElementById("countryStrongestValue"),
  countryStrongestPlace: document.getElementById("countryStrongestPlace"),
  countryLatestValue: document.getElementById("countryLatestValue"),
  countryLatestPlace: document.getElementById("countryLatestPlace"),
  countryTimeline: document.getElementById("countryTimeline"),
  countryTimelineCaption: document.getElementById("countryTimelineCaption"),
  countryTimelineDesc: document.getElementById("countryTimelineDesc"),
  countryTimelineMarks: document.getElementById("countryTimelineMarks"),
  countryFocusMethod: document.getElementById("countryFocusMethod"),
  countryFocusEmpty: document.getElementById("countryFocusEmpty"),
  storyIntensityValue: document.getElementById("storyIntensityValue"),
  storyIntensityMarker: document.getElementById("storyIntensityMarker"),
  storyIntensitySource: document.getElementById("storyIntensitySource"),
  storyHistoryLabel: document.getElementById("storyHistoryLabel"),
  storyHistoryDetail: document.getElementById("storyHistoryDetail"),
  storyHistoryTrack: document.getElementById("storyHistoryTrack"),
  storyExposureLabel: document.getElementById("storyExposureLabel"),
  storyExposureDetail: document.getElementById("storyExposureDetail"),
  storyRegion: document.getElementById("storyRegion"),
};

const initialUrlState = readUrlState();
const sonifier = new Sonifier();
let globe = null;
let feed = initialUrlState.feed;
let inflight = null;
let refreshTimer = null;
let fpsAccum = 0;
let fpsFrames = 0;
let allQuakes = [];
let sourceQuakes = [];
let sequences = [];
let feedGeneratedAt = Date.now();
let timelineProgress = initialUrlState.timeline;
let timelinePlaying = false;
let colorMode = initialUrlState.colorMode;
let sunEnabled = initialUrlState.sunlight;
let platesEnabled = initialUrlState.plates;
let sequencesEnabled = initialUrlState.sequences;
let feltEnabled = initialUrlState.felt;
const filters = {
  minMagnitude: initialUrlState.minMagnitude,
  depth: initialUrlState.depth,
  tsunami: initialUrlState.tsunamiOnly,
};
let bootLabelTimer = null;
let intro = null;
let story = null;
let countryMatches = [];
let countrySelection = -1;
let countryBorderData = null;
let countryFlightTimer = null;
let countryStatsCache = null;
let selectedCountryCode = initialUrlState.country;
let selectedEventId = initialUrlState.compare ? null : initialUrlState.event;
let compareFirstId = null;
let compareSecondId = null;
let compareTagFrame = 0;
let selectedSequence = null;
let restoringUrl = false;
let urlSyncTimer = null;
let copyTimer = null;
let eventCloseTimer = null;
let eventHistoryToken = 0;
/** Origin-solution facts per event id, filled in as USGS detail documents load. */
const solutionQuality = new Map();
let comparisonQualityToken = 0;

function setBootStage(percent, label) {
  dom.bootProgress.style.width = `${percent}%`;
  dom.bootPercent.textContent = `${String(Math.round(percent)).padStart(2, "0")}%`;
  window.clearTimeout(bootLabelTimer);
  dom.bootLabel.classList.add("is-changing");
  bootLabelTimer = window.setTimeout(() => {
    dom.bootLabel.textContent = label;
    dom.bootLabel.classList.remove("is-changing");
  }, 140);
}

function showFailure(title, body) {
  dom.failureTitle.textContent = title;
  dom.failureBody.textContent = body;
  dom.failure.hidden = false;
  dom.boot.classList.add("is-done");
}

/** Resolves once the flight lands, so the HUD reveal can follow it. */
function whenIntroFinished() {
  if (!intro || intro.finished) return Promise.resolve();
  return new Promise((resolve) => {
    const poll = () => (intro.finished ? resolve() : requestAnimationFrame(poll));
    poll();
  });
}

function buildLegend() {
  dom.legend.innerHTML = "";
  const isDepth = colorMode === "depth";
  const stops = isDepth ? DEPTH_STOPS : MAG_STOPS;
  dom.legendLabel.textContent = isDepth ? "Depth below surface" : "Magnitude";

  for (const stop of stops) {
    const row = document.createElement("div");
    row.className = "legend__row";

    const dot = document.createElement("span");
    dot.className = "legend__swatch";
    const color = isDepth ? depthColor(stop.depth) : magColor(stop.mag);
    dot.style.background = `#${color.getHexString()}`;
    dot.style.color = `#${color.getHexString()}`;

    const text = document.createElement("span");
    text.textContent = stop.label;

    row.append(dot, text);
    dom.legend.append(row);
  }
}

function updateReadout(quakes, generated) {
  dom.statCount.textContent = quakes.length.toLocaleString();
  const stamp = new Date(generated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  dom.statusText.textContent = `USGS · updated ${stamp}`;
  dom.liveDot.classList.add("is-live");
  dom.feedLabel.textContent = FEEDS[feed] || feed;

  if (!quakes.length) {
    dom.statMax.textContent = "--";
    dom.statMaxPlace.textContent = "";
    dom.statLatest.textContent = "--";
    dom.statLatestPlace.textContent = "";
    return;
  }

  const strongest = quakes.reduce((a, b) => (b.mag > a.mag ? b : a));
  dom.statMax.textContent = `M ${strongest.mag.toFixed(1)}`;
  dom.statMaxPlace.textContent = strongest.place;
  dom.statMaxPlace.title = strongest.place;

  const latest = quakes.reduce((a, b) => (b.time > a.time ? b : a));
  dom.statLatest.textContent = relativeTime(latest.time);
  dom.statLatestPlace.textContent = latest.place;
  dom.statLatestPlace.title = latest.place;

}

function currentUrlState() {
  return {
    feed,
    minMagnitude: filters.minMagnitude,
    depth: filters.depth,
    tsunamiOnly: filters.tsunami,
    colorMode,
    plates: platesEnabled,
    sunlight: sunEnabled,
    sequences: sequencesEnabled,
    felt: feltEnabled,
    timeline: timelineProgress,
    country: selectedEventId || compareFirstId ? null : selectedCountryCode,
    event: compareSecondId || selectedEventId,
    compare: compareFirstId,
  };
}

function syncUrl(mode = "replace", immediate = false) {
  if (restoringUrl) return;
  window.clearTimeout(urlSyncTimer);
  if (immediate || mode === "push") {
    writeUrlState(currentUrlState(), mode);
    return;
  }
  urlSyncTimer = window.setTimeout(() => writeUrlState(currentUrlState(), "replace"), 140);
}

function timelineVisibleCount(progress) {
  if (!allQuakes.length) return 0;
  const first = allQuakes[0].time;
  const span = Math.max(1, allQuakes[allQuakes.length - 1].time - first);
  const cutoff = first + span * progress;
  let low = 0;
  let high = allQuakes.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (allQuakes[mid].time <= cutoff) low = mid + 1;
    else high = mid;
  }
  return low;
}

function setTimeline(progress, { fromInput = false, sync = true } = {}) {
  const previousProgress = timelineProgress;
  const previousVisible = timelineVisibleCount(previousProgress);
  timelineProgress = Math.max(0, Math.min(1, progress));
  const visible = globe.setTimeline(timelineProgress);
  const percent = timelineProgress * 100;

  if (!fromInput) dom.timelineRange.value = Math.round(timelineProgress * 1000);
  dom.timelineFill.style.width = `${percent}%`;
  dom.visibleCount.textContent = visible.toLocaleString();
  dom.liveButton.classList.toggle("is-live", timelineProgress > 0.995);

  if (!allQuakes.length) {
    dom.timelineDate.textContent = "No events";
    refreshCountryBriefing();
    return;
  }

  const first = allQuakes[0].time;
  const last = allQuakes[allQuakes.length - 1].time;
  const cursor = first + (last - first) * timelineProgress;
  dom.timelineDate.textContent = timelineProgress > 0.995
    ? "Live view"
    : new Date(cursor).toLocaleString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

  if ((timelinePlaying || fromInput) && timelineProgress !== previousProgress) {
    const crossed = fromInput
      ? [allQuakes[Math.max(0, visible - 1)]].filter(Boolean)
      : allQuakes.slice(previousVisible, visible);
    sonifier.timelineCrossed(crossed, { preview: fromInput });
  }
  refreshCountryBriefing();
  if (sync) syncUrl("replace");
}

/** The instant the view currently represents: the scrub cursor, or now. */
function displayTime() {
  if (!allQuakes.length || timelineProgress > 0.995) return Date.now();
  const first = allQuakes[0].time;
  const last = allQuakes[allQuakes.length - 1].time;
  return first + (last - first) * timelineProgress;
}

/** Keeps the terminator tied to the time being shown, not just the wall clock. */
function updateSun() {
  const { lat, lon } = subsolarPoint(displayTime());
  globe.setSunDirection(lat, lon);
}

function normalizedSearch(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();
}

function matchesDepth(quake) {
  if (filters.depth === "all") return true;
  if (quake.depth === null) return false;
  if (filters.depth === "shallow") return quake.depth < 70;
  if (filters.depth === "intermediate") return quake.depth >= 70 && quake.depth < 300;
  return quake.depth >= 300;
}

function activeFilterCount() {
  return Number(filters.minMagnitude > -10) +
    Number(filters.depth !== "all") +
    Number(filters.tsunami);
}

function refreshFilterUI() {
  const active = activeFilterCount();
  dom.filterBadge.hidden = active === 0;
  dom.filterBadge.textContent = String(active);
  dom.filterToggle.setAttribute(
    "aria-label",
    active ? `Filter events, ${active} active ${active === 1 ? "filter" : "filters"}` : "Filter events, no filters active"
  );
  dom.filterToggle.classList.toggle("is-active", active > 0 || !dom.filterPanel.hidden);
  dom.filterCount.textContent = `${allQuakes.length.toLocaleString()} matching ${allQuakes.length === 1 ? "event" : "events"}`;
  dom.filterSummary.textContent = active
    ? `${allQuakes.length.toLocaleString()} of ${sourceQuakes.length.toLocaleString()} shown`
    : "Showing all events";
  dom.filterEmpty.hidden = allQuakes.length > 0 || sourceQuakes.length === 0;
  dom.feedLabel.textContent = `${FEEDS[feed] || feed}${active ? " · filtered" : ""}`;
}

function applyFilters({ timeline = 1, sync = true } = {}) {
  allQuakes = sourceQuakes.filter((quake) => {
    if (quake.mag < filters.minMagnitude) return false;
    if (!matchesDepth(quake)) return false;
    if (filters.tsunami && !quake.tsunami) return false;
    return true;
  });

  story?.stop();
  stopTimeline();
  closeEventCard({ sync: false });
  closeSequenceCard();
  globe.setQuakes(allQuakes);
  refreshComparisonAfterDataChange();
  sequences = clusterQuakes(allQuakes);
  globe.setSequences(sequences);
  globe.setSequencesVisible(sequencesEnabled);
  globe.setFeltVisible(feltEnabled);
  dom.sequenceBadge.textContent = sequences.length.toLocaleString();
  setTimeline(timeline, { sync: false });
  updateReadout(allQuakes, feedGeneratedAt);
  refreshFilterUI();
  if (sync) syncUrl("replace");
}

function resetFilters() {
  filters.minMagnitude = -10;
  filters.depth = "all";
  filters.tsunami = false;
  dom.placeSearch.value = "";
  renderCountryResults("");
  dom.tsunamiFilter.checked = false;
  for (const button of dom.magnitudeFilters.querySelectorAll(".filter-chip")) {
    const selected = Number(button.dataset.value) === -10;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  for (const button of dom.depthFilters.querySelectorAll(".filter-chip")) {
    const selected = button.dataset.value === "all";
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  selectedEventId = null;
  applyFilters();
}

function countryCoordinates(country) {
  const lat = `${Math.abs(country.lat).toFixed(1)}°${country.lat >= 0 ? "N" : "S"}`;
  const lon = `${Math.abs(country.lon).toFixed(1)}°${country.lon >= 0 ? "E" : "W"}`;
  return `${lat}, ${lon}`;
}

function renderCountryResults(query) {
  countryMatches = searchCountries(query);
  countrySelection = countryMatches.length ? 0 : -1;
  dom.countryResults.replaceChildren();

  if (!normalizedSearch(query)) {
    dom.countryResults.hidden = true;
    dom.placeSearch.setAttribute("aria-expanded", "false");
    dom.placeSearch.removeAttribute("aria-activedescendant");
    return;
  }

  if (!countryMatches.length) {
    const empty = document.createElement("p");
    empty.className = "country-results__empty";
    empty.textContent = "No country found";
    dom.countryResults.append(empty);
  } else {
    countryMatches.forEach((country, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.id = `country-option-${country.code}`;
      button.className = `country-result${index === countrySelection ? " is-selected" : ""}`;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(index === countrySelection));
      button.title = `${country.name} · ${country.region} · ${countryCoordinates(country)}`;
      button.dataset.index = String(index);

      const code = document.createElement("span");
      code.className = "country-result__code";
      code.textContent = country.code;

      const copy = document.createElement("span");
      copy.className = "country-result__copy";
      const name = document.createElement("strong");
      name.textContent = country.name;
      const region = document.createElement("small");
      region.textContent = `${country.region} · ${countryCoordinates(country)}`;
      copy.append(name, region);

      const arrow = document.createElement("span");
      arrow.className = "country-result__arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";
      button.append(code, copy, arrow);
      dom.countryResults.append(button);
    });
  }

  dom.countryResults.hidden = false;
  dom.placeSearch.setAttribute("aria-expanded", "true");
  updateCountrySelection();
}

function updateCountrySelection() {
  const options = [...dom.countryResults.querySelectorAll(".country-result")];
  options.forEach((option, index) => {
    const selected = index === countrySelection;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-selected", String(selected));
  });
  const active = options[countrySelection];
  if (active) {
    dom.placeSearch.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
  } else {
    dom.placeSearch.removeAttribute("aria-activedescendant");
  }
}

function clearCountryNavigation({ clearSelection = true, sync = true } = {}) {
  window.clearTimeout(countryFlightTimer);
  document.body.classList.remove("is-country-flight");
  dom.countryFocus.hidden = true;
  globe?.clearCountryFocus();
  if (clearSelection) selectedCountryCode = null;
  if (sync) syncUrl("replace");
}

function filterContextLabel() {
  const context = [];
  if (filters.minMagnitude > -10) context.push(`M ${filters.minMagnitude}+`);
  if (filters.depth !== "all") context.push(DEPTH_LABELS[filters.depth].toLocaleLowerCase());
  if (filters.tsunami) context.push("tsunami flagged");
  const timeline = timelineProgress > 0.995 ? "live timeline" : "timeline cursor";
  return `${FEEDS[feed] || feed} · ${context.length ? context.join(" · ") : "all events"} · ${timeline}`;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  return element;
}

function timelineSample(events, limit = 180) {
  if (events.length <= limit) return [...events];
  const chronological = [...events].sort((a, b) => a.time - b.time);
  const keep = new Map();
  const stride = chronological.length / (limit - 12);
  for (let index = 0; index < limit - 12; index += 1) {
    const event = chronological[Math.floor(index * stride)];
    keep.set(event.id, event);
  }
  for (const event of [...events].sort((a, b) => b.mag - a.mag).slice(0, 12)) {
    keep.set(event.id, event);
  }
  return [...keep.values()].sort((a, b) => a.time - b.time);
}

function renderCountryTimeline(events, country) {
  const marks = dom.countryTimelineMarks;
  marks.replaceChildren();
  const ordered = [...events].sort((a, b) => a.time - b.time);
  dom.countryTimeline.classList.toggle("is-empty", ordered.length === 0);

  if (!ordered.length) {
    dom.countryTimelineCaption.textContent = "No events in this view";
    dom.countryTimelineDesc.textContent = `No earthquakes are visible for ${country.name} in the current time range and filters.`;
    return;
  }

  const sample = timelineSample(ordered);
  const start = sourceQuakes.length
    ? Math.min(...sourceQuakes.map((event) => event.time))
    : ordered[0].time;
  const end = Math.max(start + 1, displayTime());
  const minMag = Math.min(...sample.map((event) => event.mag));
  const maxMag = Math.max(...sample.map((event) => event.mag));
  const magnitudeFloor = Math.max(0, Math.floor((minMag - 0.5) * 2) / 2);
  const magnitudeRange = Math.max(0.5, maxMag - magnitudeFloor);

  for (const event of sample) {
    const timePosition = Math.max(0, Math.min(1, (event.time - start) / (end - start)));
    const x = 10 + timePosition * 292;
    const normalizedMagnitude = Math.max(
      0,
      Math.min(1, (event.mag - magnitudeFloor) / magnitudeRange)
    );
    const y = 94 - normalizedMagnitude * 72;
    const radius = 2.2 + normalizedMagnitude * 3.8;
    const color = `#${depthColor(event.depth).getHexString()}`;
    const stem = svgElement("line", {
      class: "country-timeline__stem",
      x1: x,
      x2: x,
      y1: 96,
      y2: y,
    });
    const circle = svgElement("circle", {
      "aria-label": `Magnitude ${event.mag.toFixed(1)}, ${event.place}, ${relativeTime(event.time)}`,
      class: "country-timeline__event",
      cx: x,
      cy: y,
      fill: color,
      r: radius,
      role: "button",
      tabindex: "0",
    });
    const title = svgElement("title");
    title.textContent = `M ${event.mag.toFixed(1)} · ${event.place} · ${relativeTime(event.time)}`;
    circle.append(title);
    circle.dataset.eventId = event.id;
    circle.addEventListener("click", () => chooseEvent(event));
    circle.addEventListener("keydown", (keyboardEvent) => {
      if (keyboardEvent.key !== "Enter" && keyboardEvent.key !== " ") return;
      keyboardEvent.preventDefault();
      chooseEvent(event);
    });
    marks.append(stem, circle);
  }

  const startLabel = new Date(start).toLocaleDateString([], { month: "short", day: "numeric" });
  dom.countryTimelineCaption.textContent =
    `${ordered.length.toLocaleString()} ${ordered.length === 1 ? "event" : "events"} · ${startLabel} to now`;
  dom.countryTimelineDesc.textContent =
    `${ordered.length} ${ordered.length === 1 ? "earthquake" : "earthquakes"} for ${country.name}, ordered from oldest to newest. ` +
    `Magnitude ranges from ${minMag.toFixed(1)} to ${maxMag.toFixed(1)}. ` +
    "Higher and larger circles are stronger; colour represents depth. Each event can be opened.";
}

function storyCountryContext(quake) {
  if (!countryBorderData) return null;
  for (const country of COUNTRIES) {
    if (pointInCountry(quake.lat, quake.lon, countryBorderData[country.code])) {
      return { name: country.name, region: country.region, relation: "inside" };
    }
  }
  let nearest = null;
  let nearestKm = Infinity;
  for (const country of COUNTRIES) {
    const km = distanceKm(quake.lat, quake.lon, country.lat, country.lon);
    if (km < nearestKm) {
      nearest = country;
      nearestKm = km;
    }
  }
  return nearest && nearestKm <= 1200
    ? { name: nearest.name, region: nearest.region, relation: "near", distanceKm: nearestKm }
    : null;
}

async function regionalComparison(quake) {
  const history = await fetchRegionalHistory(quake, {
    radiusKm: 500,
    minMagnitude: 2.5,
  });
  return compareWithHistory(quake, history, {
    radiusKm: 500,
    minMagnitude: 2.5,
  });
}

function formatPopulation(value) {
  if (!Number.isFinite(value)) return "Not modeled";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M people`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K people`;
  return `${value.toLocaleString()} ${value === 1 ? "person" : "people"}`;
}

async function getStoryContext(quake) {
  const country = storyCountryContext(quake);
  const [comparisonResult, exposureResult, qualityResult] = await Promise.allSettled([
    regionalComparison(quake),
    fetchPagerExposure(quake),
    fetchSolutionQuality(quake),
  ]);
  if (qualityResult.status === "fulfilled") solutionQuality.set(quake.id, qualityResult.value);
  if (comparisonResult.status === "rejected") {
    console.warn("[terra] regional history unavailable", comparisonResult.reason);
  }
  if (exposureResult.status === "rejected") {
    console.warn("[terra] PAGER exposure unavailable", exposureResult.reason);
  }
  return {
    comparison: comparisonResult.status === "fulfilled" ? comparisonResult.value : null,
    country,
    exposure: exposureResult.status === "fulfilled" ? exposureResult.value : null,
    quality: qualityResult.status === "fulfilled" ? qualityResult.value : null,
  };
}

async function loadEventHistory(quake) {
  const token = ++eventHistoryToken;
  dom.eventHistoryLabel.textContent = "Reading local history";
  dom.eventHistoryDetail.textContent = "Checking M2.5+ events within 500 km.";
  dom.eventHistoryTrack.style.setProperty("--history-scale", "0");
  dom.eventExposure.textContent = "Checking PAGER";
  const [comparisonResult, exposureResult, qualityResult] = await Promise.allSettled([
    regionalComparison(quake),
    fetchPagerExposure(quake),
    fetchSolutionQuality(quake),
  ]);
  if (token !== eventHistoryToken || selectedEventId !== quake.id) return;

  if (qualityResult.status === "fulfilled") {
    solutionQuality.set(quake.id, qualityResult.value);
    renderEventQuality(quake, qualityResult.value);
    refreshComparisonQuality(quake.id);
  } else {
    console.warn("[terra] solution quality unavailable", qualityResult.reason);
  }

  if (comparisonResult.status === "fulfilled") {
    const comparison = comparisonResult.value;
    dom.eventHistoryLabel.textContent = comparison.label;
    dom.eventHistoryDetail.textContent = comparison.detail;
    dom.eventHistoryTrack.style.setProperty("--history-scale", String(comparison.percentile / 100));
  } else {
    console.warn("[terra] event history unavailable", comparisonResult.reason);
    dom.eventHistoryLabel.textContent = "History unavailable";
    dom.eventHistoryDetail.textContent = "The live event is available, but its regional catalog comparison could not be loaded.";
  }

  if (exposureResult.status === "rejected") {
    console.warn("[terra] event PAGER exposure unavailable", exposureResult.reason);
  }
  const exposure = exposureResult.status === "fulfilled" ? exposureResult.value : null;
  dom.eventExposure.textContent = exposure
    ? `${formatPopulation(exposure.felt)} may have felt it`
    : "No official USGS estimate";
}

/** USGS magnitude codes, spelled out so the scale is readable without a glossary. */
const MAG_SCALES = {
  mb: "Body wave (mb)",
  md: "Duration (Md)",
  mh: "Hand computed (Mh)",
  ml: "Local (ML)",
  mlv: "Local vertical (MLv)",
  ms: "Surface wave (Ms)",
  ms_20: "Surface wave (Ms20)",
  mw: "Moment (Mw)",
  mwb: "Moment body wave (Mwb)",
  mwc: "Moment centroid (Mwc)",
  mwr: "Moment regional (Mwr)",
  mww: "Moment W-phase (Mww)",
};

function magScaleLabel(type) {
  if (!type) return null;
  return MAG_SCALES[String(type).toLowerCase()] || String(type);
}

function qualityRow(grid, label, value) {
  if (value === null || value === undefined || value === "") return;
  const row = document.createElement("div");
  const name = document.createElement("span");
  name.textContent = label;
  const strong = document.createElement("strong");
  strong.textContent = value;
  row.append(name, strong);
  grid.append(row);
}

/**
 * Everything here is reported by USGS rather than inferred. `depthFixed` comes
 * from the origin product's depth type, which is the only trustworthy way to
 * tell a measured 10 km from the 10 km an analyst assigns when the arrivals
 * cannot resolve it.
 */
function renderEventQuality(quake, quality) {
  const reviewStatus = quality?.reviewStatus || quake.status || null;
  const depthFixed = Boolean(quality?.depthFixed);

  if (quake.depth !== null) {
    dom.eventDepth.textContent = depthFixed
      ? `${quake.depth.toFixed(1)} km (not measured)`
      : `${quake.depth.toFixed(1)} km`;
  }
  dom.eventDepthCaveat.hidden = !depthFixed;
  dom.eventDepthCaveat.textContent = depthFixed
    ? `The recordings could not determine this earthquake's depth. USGS therefore used ${quake.depth.toFixed(0)} km as a standard estimate, not a measured value. This is why many earthquakes show the same depth.`
    : "";

  dom.eventQualityStatus.classList.toggle("is-reviewed", reviewStatus === "reviewed");
  dom.eventQualityStatus.classList.toggle("is-automatic", reviewStatus === "automatic");
  dom.eventQualityStatusText.textContent = reviewStatus === "reviewed"
    ? "Reviewed by a USGS analyst"
    : reviewStatus === "automatic"
      ? "Automatic solution — USGS may revise it"
      : "Review status not published";

  const grid = dom.eventQualityGrid;
  grid.replaceChildren();
  if (depthFixed) {
    qualityRow(grid, "Depth", "Standard estimate");
  } else if (Number.isFinite(quality?.depthError)) {
    qualityRow(grid, "Depth", `± ${quality.depthError.toFixed(1)} km`);
  }
  if (Number.isFinite(quality?.horizontalError)) {
    qualityRow(grid, "Epicentre", `± ${quality.horizontalError.toFixed(1)} km`);
  }
  const stations = Number.isFinite(quality?.stations) ? quality.stations : quake.stations;
  if (Number.isFinite(stations)) qualityRow(grid, "Stations used", stations.toLocaleString());
  const gap = Number.isFinite(quality?.gap) ? quality.gap : quake.gap;
  if (Number.isFinite(gap)) qualityRow(grid, "Azimuthal gap", `${Math.round(gap)}°`);
  const nearest = Number.isFinite(quality?.nearestStationDeg)
    ? quality.nearestStationDeg
    : quake.nearestStationDeg;
  if (Number.isFinite(nearest)) {
    qualityRow(grid, "Nearest station", `${Math.round(nearest * 111.2).toLocaleString()} km`);
  }
  const scale = magScaleLabel(quality?.magType || quake.magType);
  if (scale) {
    qualityRow(grid, "Magnitude scale", Number.isFinite(quality?.magError)
      ? `${scale} ± ${quality.magError.toFixed(2)}`
      : scale);
  }
  if (quality?.source) qualityRow(grid, "Reported by", `${quality.source} network`);

  dom.eventQuality.hidden = !reviewStatus && !grid.childElementCount;
}

function refreshCountryBriefing() {
  if (!selectedCountryCode || dom.countryFocus.hidden) return;
  const country = COUNTRIES.find((item) => item.code === selectedCountryCode);
  if (!country) return;

  if (
    !countryStatsCache ||
    countryStatsCache.countryCode !== country.code ||
    countryStatsCache.quakes !== allQuakes
  ) {
    countryStatsCache = {
      countryCode: country.code,
      quakes: allQuakes,
      stats: countrySeismicStats(allQuakes, country, countryBorderData),
    };
  }
  const base = countryStatsCache.stats;
  const visibleThrough = (quake) => quake.timelinePosition <= timelineProgress;
  const inside = base.inside.filter(visibleThrough);
  const nearby = base.nearby.filter(visibleThrough);
  const primary = base.usesBorders && inside.length ? inside : nearby;
  const strongest = primary.reduce((best, quake) => !best || quake.mag > best.mag ? quake : best, null);
  const latest = primary.reduce((best, quake) => !best || quake.time > best.time ? quake : best, null);
  dom.countryFocusContext.textContent = filterContextLabel();
  dom.countryInsideCount.textContent = base.usesBorders ? inside.length.toLocaleString() : "—";
  dom.countryNearbyCount.textContent = nearby.length.toLocaleString();
  dom.countryFocusMethod.textContent = base.usesBorders
    ? `Inside uses Natural Earth borders. Nearby counts distinct events within ${base.nearbyKm} km outside the border; strongest and latest fall back to nearby when none occurred inside.`
    : `Border unavailable for this country. Nearby, strongest, and latest use a clearly approximate ${base.nearbyKm} km radius around its navigation centroid.`;
  dom.countryFocusEmpty.hidden = Boolean(strongest || latest);
  dom.countryFocusEmpty.textContent = base.usesBorders
    ? "No earthquakes inside this country in the current view."
    : "No earthquakes inside the nearby centroid proxy in the current view.";

  dom.countryStrongest.disabled = !strongest;
  dom.countryStrongest.dataset.eventId = strongest?.id || "";
  dom.countryStrongestValue.textContent = strongest ? `M ${strongest.mag.toFixed(1)}` : "--";
  dom.countryStrongestPlace.textContent = strongest?.place || "";
  dom.countryStrongestPlace.title = strongest?.place || "";
  dom.countryLatestValue.textContent = latest ? relativeTime(latest.time) : "--";
  dom.countryLatestPlace.textContent = latest?.place || "";
  dom.countryLatestPlace.title = latest?.place || "";
  renderCountryTimeline([...inside, ...nearby], country);
}

function selectCountry(country, { sync = true, duration = null } = {}) {
  if (!country) return;
  story?.stop();
  stopTimeline();
  closeEventCard({ sync: false });
  clearComparison({ sync: false });
  closeSequenceCard();
  clearCountryNavigation({ clearSelection: false, sync: false });
  selectedCountryCode = country.code;
  selectedEventId = null;

  dom.placeSearch.value = country.name;
  dom.countryResults.hidden = true;
  dom.placeSearch.setAttribute("aria-expanded", "false");
  setFilterPanel(false);

  dom.countryFocusCode.textContent = country.code;
  dom.countryFocusName.textContent = country.name;
  dom.countryFocusRegion.textContent = country.region;
  dom.countryFocusCoords.textContent = countryCoordinates(country);
  dom.countryFocusKicker.textContent = "Seismic briefing";
  dom.countryFocus.hidden = false;
  refreshCountryBriefing();
  document.body.classList.add("is-country-flight");
  const flightDuration = duration ?? (REDUCED_MOTION ? 1 : 3200);
  globe.flyToLocation(country.lat, country.lon, {
    duration: flightDuration,
    countryCode: country.code,
  });

  countryFlightTimer = window.setTimeout(() => {
    document.body.classList.remove("is-country-flight");
  }, flightDuration);
  if (sync) syncUrl("push", true);
}

function setFilterPanel(open) {
  dom.filterPanel.hidden = !open;
  dom.filterToggle.setAttribute("aria-expanded", String(open));
  dom.filterToggle.classList.toggle("is-active", open || activeFilterCount() > 0);
  if (open) {
    setLayersPanel(false);
    setSharePanel(false);
    renderCountryResults(dom.placeSearch.value);
    window.setTimeout(() => dom.placeSearch.focus(), 50);
  } else {
    dom.countryResults.hidden = true;
    dom.placeSearch.setAttribute("aria-expanded", "false");
  }
}

function stopTimeline() {
  timelinePlaying = false;
  dom.playButton.classList.remove("is-playing");
  dom.playButton.setAttribute("aria-label", "Play timeline");
}

function startTimeline() {
  story?.stop();
  if (timelineProgress > 0.995) setTimeline(0);
  timelinePlaying = true;
  dom.playButton.classList.add("is-playing");
  dom.playButton.setAttribute("aria-label", "Pause timeline");
  globe.controls.autoRotate = true;
}

async function load(nextFeed, { timeline = 1, sync = true } = {}) {
  if (inflight) inflight.abort();
  const request = new AbortController();
  inflight = request;

  feed = nextFeed;
  dom.statusText.textContent = "Fetching USGS feed";
  dom.liveDot.classList.remove("is-live");

  try {
    const { quakes, generated } = await fetchQuakes(feed, request.signal);
    sourceQuakes = [...quakes].sort((a, b) => a.time - b.time);
    feedGeneratedAt = generated;
    applyFilters({ timeline, sync });
    return true;
  } catch (err) {
    if (err.name === "AbortError") return false;
    console.error("[terra]", err);
    dom.liveDot.classList.remove("is-live");
    dom.statusText.textContent = "USGS feed unavailable";
    if (!globe.quakes.length) {
      showFailure(
        "Could not reach the USGS feed",
        `${err.message}. The globe pulls live data from earthquake.usgs.gov, so it needs a network connection and that host must be reachable.`
      );
    }
    return false;
  } finally {
    if (inflight === request) inflight = null;
  }
}

function scheduleRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    // Rebuilding the marker buffers mid-chapter would pop the camera's subject.
    if (document.hidden || story?.active) return;
    load(feed, { timeline: timelineProgress, sync: false });
  }, REFRESH_MS);
}

async function refreshTelemetry() {
  if (inflight || dom.telemetryRefresh.disabled) return;
  dom.telemetryRefresh.disabled = true;
  dom.telemetryRefresh.classList.remove("is-complete");
  dom.telemetryRefresh.classList.add("is-refreshing");
  dom.telemetryRefresh.setAttribute("aria-label", "Refreshing live USGS data");
  dom.telemetryRefreshStatus.textContent = "Refreshing live USGS data";
  dom.telemetryRefreshTip.textContent = "Checking USGS now";

  const loaded = await load(feed, { timeline: timelineProgress, sync: false });
  const stamp = new Date(feedGeneratedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  dom.telemetryRefresh.classList.remove("is-refreshing");
  dom.telemetryRefresh.disabled = false;
  scheduleRefresh();

  if (loaded) {
    dom.telemetryRefresh.classList.add("is-complete");
    dom.telemetryRefreshStatus.textContent = `USGS data checked. Feed current as of ${stamp}`;
    dom.telemetryRefreshTip.textContent = `Feed current as of ${stamp}`;
    dom.telemetryRefresh.setAttribute("aria-label", `Refresh complete. Feed current as of ${stamp}`);
  } else {
    dom.telemetryRefreshStatus.textContent = "Could not refresh. Existing data remains visible";
    dom.telemetryRefreshTip.textContent = "Could not refresh · try again";
    dom.telemetryRefresh.setAttribute("aria-label", "Refresh failed. Try again");
  }

  window.setTimeout(() => {
    dom.telemetryRefresh.classList.remove("is-complete");
    dom.telemetryRefresh.setAttribute("aria-label", "Refresh live USGS data now");
    dom.telemetryRefreshTip.textContent = "Refresh now · automatic every 2 minutes";
  }, 2600);
}

function bindRanges() {
  dom.ranges.addEventListener("click", (e) => {
    const btn = e.target.closest(".range");
    if (!btn || btn.classList.contains("is-active")) return;
    for (const b of dom.ranges.querySelectorAll(".range")) b.classList.remove("is-active");
    btn.classList.add("is-active");
    clearCountryNavigation();
    story?.stop();
    stopTimeline();
    closeEventCard({ sync: false });
    clearComparison({ sync: false });
    document.body.classList.add("is-switching");
    selectedEventId = null;
    selectedCountryCode = null;
    load(btn.dataset.feed, { sync: false }).then((loaded) => {
      if (loaded) syncUrl("push", true);
    });
    window.setTimeout(() => document.body.classList.remove("is-switching"), 500);
  });
}

/** Enabled-layer count on the Display button, so state survives a closed panel. */
function refreshLayerBadge() {
  const active = Number(platesEnabled) + Number(sunEnabled) + Number(sequencesEnabled) +
    Number(feltEnabled) + Number(sonifier.enabled);
  dom.layerBadge.hidden = active === 0;
  dom.layerBadge.textContent = String(active);
  dom.layersToggle.setAttribute(
    "aria-label",
    `Display options, ${active} of 5 layers on`
  );
  dom.layersToggle.classList.toggle("is-active", !dom.layersPanel.hidden);
}

function setLayersPanel(open) {
  if (open) {
    setFilterPanel(false);
    setSharePanel(false);
  }
  dom.layersPanel.hidden = !open;
  dom.layersToggle.setAttribute("aria-expanded", String(open));
  refreshLayerBadge();
  if (open) window.setTimeout(() => dom.layersClose.focus(), 50);
}

function setColorMode(mode) {
  colorMode = mode === "depth" ? "depth" : "magnitude";
  for (const chip of dom.colorModes.querySelectorAll(".filter-chip")) {
    const selected = chip.dataset.mode === colorMode;
    chip.classList.toggle("is-active", selected);
    chip.setAttribute("aria-pressed", String(selected));
  }
  globe.setColorMode(colorMode);
  refreshComparisonAfterDataChange();
  buildLegend();
}

async function setSoundEnabled(requested) {
  let active = false;
  try {
    active = await sonifier.setEnabled(requested);
  } catch (error) {
    console.warn("[terra] sonification unavailable", error);
  }
  dom.soundToggle.checked = active;
  dom.soundVolumeRow.hidden = !active;
  refreshLayerBadge();
}

function bindToolbar() {
  dom.telemetryRefresh.addEventListener("click", refreshTelemetry);
  dom.layersToggle.addEventListener("click", () => setLayersPanel(dom.layersPanel.hidden));
  dom.layersClose.addEventListener("click", () => {
    setLayersPanel(false);
    dom.layersToggle.focus();
  });

  dom.colorModes.addEventListener("click", (event) => {
    const chip = event.target.closest(".filter-chip");
    if (!chip || chip.dataset.mode === colorMode) return;
    setColorMode(chip.dataset.mode);
    syncUrl();
  });

  dom.plateToggle.addEventListener("change", () => {
    platesEnabled = dom.plateToggle.checked;
    globe.setPlatesVisible(platesEnabled);
    refreshLayerBadge();
    syncUrl();
  });

  dom.sunToggle.addEventListener("change", () => {
    sunEnabled = dom.sunToggle.checked;
    globe.setNightMode(sunEnabled);
    refreshLayerBadge();
    syncUrl();
  });

  dom.sequenceToggle.addEventListener("change", () => {
    sequencesEnabled = dom.sequenceToggle.checked;
    globe.setSequencesVisible(sequencesEnabled);
    if (!sequencesEnabled) closeSequenceCard();
    refreshLayerBadge();
    syncUrl();
  });

  dom.feltToggle.addEventListener("change", () => {
    feltEnabled = dom.feltToggle.checked;
    globe.setFeltVisible(feltEnabled);
    refreshLayerBadge();
    syncUrl();
  });

  // Audio can only start inside this gesture, so the checkbox reflects whatever
  // the AudioContext actually granted rather than what was requested.
  dom.soundToggle.addEventListener("change", () => setSoundEnabled(dom.soundToggle.checked));

  dom.soundVolume.addEventListener("input", () => {
    sonifier.setVolume(Number(dom.soundVolume.value) / 100);
  });

  bindShare();

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) sonifier.suspend();
    else if (sonifier.enabled) sonifier.setEnabled(true);
  });
}

const DEPTH_LABELS = {
  shallow: "Shallow, under 70 km",
  intermediate: "Intermediate, 70 to 300 km",
  deep: "Deep, 300 km and below",
};

/** Plain-language inventory of what a copied link will reopen. */
function shareSummaryRows() {
  const rows = [["Time range", FEEDS[feed] || feed]];

  const constraints = [];
  if (filters.minMagnitude > -10) constraints.push(`M ${filters.minMagnitude}+`);
  if (filters.depth !== "all") constraints.push(DEPTH_LABELS[filters.depth]);
  if (filters.tsunami) constraints.push("Tsunami flagged");
  rows.push(["Filters", constraints.length ? constraints.join(" · ") : "None"]);

  const layers = [];
  if (platesEnabled) layers.push("Plates");
  if (sunEnabled) layers.push("Sunlight");
  if (sequencesEnabled) layers.push("Clusters");
  if (feltEnabled) layers.push("Felt intensity");
  rows.push(["Layers", layers.length ? layers.join(" · ") : "None"]);

  rows.push(["Colour", colorMode === "depth" ? "By depth" : "By magnitude"]);
  rows.push(["Timeline", timelineProgress > 0.995
    ? "Live"
    : new Date(displayTime()).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })]);

  const event = selectedEventId && allQuakes.find((quake) => quake.id === selectedEventId);
  const compareFirst = quakeById(compareFirstId);
  const compareSecond = quakeById(compareSecondId);
  const country = selectedCountryCode && COUNTRIES.find((item) => item.code === selectedCountryCode);
  if (compareFirst && compareSecond) {
    rows.push(["Opens on", `${compareFirst.place} compared with ${compareSecond.place}`]);
  } else if (compareFirst) {
    rows.push(["Opens on", `Choose an event to compare with ${compareFirst.place}`]);
  } else if (event) rows.push(["Opens on", event.place]);
  else if (country) rows.push(["Opens on", country.name]);

  return rows;
}

function renderShareSummary() {
  dom.shareSummary.replaceChildren();
  for (const [label, value] of shareSummaryRows()) {
    const row = document.createElement("li");
    const key = document.createElement("span");
    key.textContent = label;
    const val = document.createElement("strong");
    val.textContent = value;
    row.append(key, val);
    dom.shareSummary.append(row);
  }
}

function setSharePanel(open) {
  if (open) {
    setFilterPanel(false);
    setLayersPanel(false);
    dom.shareUrl.value = urlForState(currentUrlState()).href;
    renderShareSummary();
    resetCopyButton();
  }
  dom.sharePanel.hidden = !open;
  dom.shareToggle.setAttribute("aria-expanded", String(open));
  dom.shareToggle.classList.toggle("is-active", open);
  if (open) {
    window.setTimeout(() => {
      dom.shareUrl.focus();
      dom.shareUrl.select();
      // Selecting parks the caret at the end; scroll back so the link reads
      // from the origin rather than a stray tail of query parameters.
      dom.shareUrl.scrollLeft = 0;
    }, 60);
  }
}

function resetCopyButton() {
  window.clearTimeout(copyTimer);
  dom.shareCopy.classList.remove("is-copied");
  dom.shareCopy.textContent = "Copy link";
  dom.shareStatus.textContent = "";
}

async function copyShareLink() {
  const url = dom.shareUrl.value;
  let copied = false;
  try {
    await navigator.clipboard.writeText(url);
    copied = true;
  } catch {
    // Clipboard API needs a secure context; the readonly field is already on
    // screen, so fall back to selecting it and letting execCommand try.
    dom.shareUrl.focus();
    dom.shareUrl.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
  }

  window.clearTimeout(copyTimer);
  dom.shareCopy.classList.toggle("is-copied", copied);
  dom.shareCopy.textContent = copied ? "Copied" : "Copy link";
  dom.shareStatus.textContent = copied
    ? "Link copied to your clipboard."
    : "Copy was blocked. The link is selected, press Ctrl+C.";
  copyTimer = window.setTimeout(resetCopyButton, 2600);
}

function bindShare() {
  dom.shareToggle.addEventListener("click", () => setSharePanel(dom.sharePanel.hidden));
  dom.shareClose.addEventListener("click", () => {
    setSharePanel(false);
    dom.shareToggle.focus();
  });
  dom.shareCopy.addEventListener("click", copyShareLink);
  dom.shareUrl.addEventListener("focus", () => dom.shareUrl.select());

  if (navigator.share) {
    dom.shareNative.hidden = false;
    dom.shareNative.addEventListener("click", async () => {
      try {
        await navigator.share({ title: "Terra · Live Seismic Globe", url: dom.shareUrl.value });
      } catch {
        // A dismissed share sheet is a normal outcome, not an error worth showing.
      }
    });
  }
}

function bindFilters() {
  dom.filterToggle.addEventListener("click", () => setFilterPanel(dom.filterPanel.hidden));
  dom.filterClose.addEventListener("click", () => setFilterPanel(false));
  dom.filterReset.addEventListener("click", resetFilters);
  dom.emptyReset.addEventListener("click", resetFilters);
  dom.countryFocusClose.addEventListener("click", () => clearCountryNavigation());
  dom.countryStrongest.addEventListener("click", () => {
    const quake = allQuakes.find((item) => item.id === dom.countryStrongest.dataset.eventId);
    if (quake) chooseEvent(quake);
  });

  dom.placeSearch.addEventListener("input", () => {
    renderCountryResults(dom.placeSearch.value);
  });
  dom.placeSearch.addEventListener("keydown", (event) => {
    if (!countryMatches.length && !["Escape", "Tab"].includes(event.key)) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      countrySelection = (countrySelection + 1) % countryMatches.length;
      updateCountrySelection();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      countrySelection = (countrySelection - 1 + countryMatches.length) % countryMatches.length;
      updateCountrySelection();
    } else if (event.key === "Enter" && countrySelection >= 0) {
      event.preventDefault();
      selectCountry(countryMatches[countrySelection]);
    } else if (event.key === "Escape") {
      dom.countryResults.hidden = true;
      dom.placeSearch.setAttribute("aria-expanded", "false");
    }
  });
  dom.countryResults.addEventListener("click", (event) => {
    const option = event.target.closest(".country-result");
    if (option) selectCountry(countryMatches[Number(option.dataset.index)]);
  });

  dom.magnitudeFilters.addEventListener("click", (event) => {
    const button = event.target.closest(".filter-chip");
    if (!button) return;
    filters.minMagnitude = Number(button.dataset.value);
    for (const item of dom.magnitudeFilters.querySelectorAll(".filter-chip")) {
      const selected = item === button;
      item.classList.toggle("is-active", selected);
      item.setAttribute("aria-pressed", String(selected));
    }
    applyFilters();
  });

  dom.depthFilters.addEventListener("click", (event) => {
    const button = event.target.closest(".filter-chip");
    if (!button) return;
    filters.depth = button.dataset.value;
    for (const item of dom.depthFilters.querySelectorAll(".filter-chip")) {
      const selected = item === button;
      item.classList.toggle("is-active", selected);
      item.setAttribute("aria-pressed", String(selected));
    }
    applyFilters();
  });

  dom.tsunamiFilter.addEventListener("change", () => {
    filters.tsunami = dom.tsunamiFilter.checked;
    applyFilters();
  });

  // All three HUD panels dismiss the same way: click off them, or press Escape.
  const panels = [
    [dom.filterPanel, dom.filterToggle, setFilterPanel],
    [dom.layersPanel, dom.layersToggle, setLayersPanel],
    [dom.sharePanel, dom.shareToggle, setSharePanel],
  ];

  document.addEventListener("pointerdown", (event) => {
    for (const [panel, toggle, setOpen] of panels) {
      if (panel.hidden) continue;
      if (panel.contains(event.target) || toggle.contains(event.target)) continue;
      setOpen(false);
    }
  });

  window.addEventListener("keydown", (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (event.key === "/" && !typing) {
      event.preventDefault();
      setFilterPanel(true);
      return;
    }
    if (event.key !== "Escape") return;
    for (const [panel, toggle, setOpen] of panels) {
      if (panel.hidden) continue;
      setOpen(false);
      toggle.focus();
      return;
    }
    if (!dom.countryFocus.hidden) clearCountryNavigation();
  });
}

function bindTimeline() {
  dom.timelineRange.addEventListener("input", () => {
    stopTimeline();
    closeEventCard();
    setTimeline(Number(dom.timelineRange.value) / 1000, { fromInput: true });
  });

  dom.playButton.addEventListener("click", () => {
    if (timelinePlaying) stopTimeline();
    else startTimeline();
  });

  dom.liveButton.addEventListener("click", () => {
    stopTimeline();
    setTimeline(1);
  });
}

function bindStory() {
  story = new StoryMode({
    globe,
    dom: {
      toggle: dom.storyToggle,
      panel: dom.storyPanel,
      contextPanel: dom.storyContext,
      count: dom.storyCount,
      mag: dom.storyMag,
      place: dom.storyPlace,
      narrative: dom.storyNarrative,
      depth: dom.storyDepth,
      coords: dom.storyCoords,
      boundary: dom.storyBoundary,
      tsunami: dom.storyTsunami,
      intensityValue: dom.storyIntensityValue,
      intensityMarker: dom.storyIntensityMarker,
      intensitySource: dom.storyIntensitySource,
      historyLabel: dom.storyHistoryLabel,
      historyDetail: dom.storyHistoryDetail,
      historyTrack: dom.storyHistoryTrack,
      exposureLabel: dom.storyExposureLabel,
      exposureDetail: dom.storyExposureDetail,
      region: dom.storyRegion,
      previous: dom.storyPrev,
      progress: dom.storyProgress,
      link: dom.storyLink,
    },
    getChapterContext: getStoryContext,
    onChapter: (quake) => sonifier.playEvent(quake, { preview: true, emphasis: 0.9 }),
    onExit: () => dom.storyToggle.classList.remove("is-active"),
    reducedMotion: REDUCED_MOTION,
  });

  const begin = () => {
    if (!allQuakes.length) return;
    clearCountryNavigation();
    stopTimeline();
    closeEventCard();
    clearComparison({ sync: false });
    setTimeline(1);
    if (story.start(allQuakes)) dom.storyToggle.classList.add("is-active");
  };

  dom.storyToggle.addEventListener("click", () => (story.active ? story.stop() : begin()));
  dom.storyNext.addEventListener("click", () => story.next());
  dom.storyPrev.addEventListener("click", () => story.previous());
  dom.storyStop.addEventListener("click", () => story.stop());
}

function quakeById(id) {
  return id ? allQuakes.find((quake) => quake.id === id) || null : null;
}

function comparisonMeta(quake, quality, side) {
  const parts = [
    Number.isFinite(quake.depth)
      ? `${formatDepth(quake.depth)} deep${quality?.depthFixed ? " (not measured)" : ""}`
      : "Depth unknown",
    side.intensity.label,
  ];
  if ((quality?.reviewStatus || quake.status) === "automatic") parts.push("Automatic solution");
  return parts.join(" · ");
}

function depthChartValue(quake, quality) {
  if (!Number.isFinite(quake.depth)) return "Unknown";
  if (quality?.depthFixed) return `${formatDepth(quake.depth)} estimate`;
  if (Number.isFinite(quality?.depthError)) {
    const value = quake.depth < 10 ? quake.depth.toFixed(1) : Math.round(quake.depth);
    return `${value} ± ${quality.depthError.toFixed(1)} km`;
  }
  return formatDepth(quake.depth);
}

/**
 * The comparison renders immediately from feed data, then upgrades itself once
 * the origin solutions arrive, so it never guesses whether a depth was measured.
 */
async function loadComparisonQuality(first, second) {
  const pending = [first, second].filter((quake) => quake && !solutionQuality.has(quake.id));
  if (!pending.length) return;
  const token = ++comparisonQualityToken;
  const results = await Promise.allSettled(pending.map((quake) => fetchSolutionQuality(quake)));
  let loaded = false;
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      solutionQuality.set(pending[index].id, result.value);
      loaded = true;
    } else {
      console.warn("[terra] solution quality unavailable", result.reason);
    }
  });
  if (!loaded || token !== comparisonQualityToken) return;
  if (compareFirstId === first.id && compareSecondId === second.id) renderComparison();
}

function refreshComparisonQuality(id) {
  if (dom.comparison.hidden) return;
  if (id !== compareFirstId && id !== compareSecondId) return;
  renderComparison();
}

function comparisonColor(quake) {
  return colorMode === "depth" ? depthColor(quake.depth) : magColor(quake.mag);
}

/** Chart rows are narrow, so drop to the settlement name when the region is long. */
function chartLabel(place) {
  const name = shortPlace(place, 40);
  if (name.length <= 20) return name;
  const head = name.split(",")[0].trim();
  return shortPlace(head, 20);
}

function setComparisonBar(element, value) {
  element.style.setProperty("--comparison-value", String(Math.min(1, Math.max(0, value))));
}

const PICKER_LIMIT = 40;
let pickerOptions = [];
let pickerActive = -1;

/**
 * Builds the custom listbox used to choose the second event. A native select
 * would render an OS menu that ignores the theme, so the list is rebuilt here
 * with the same magnitude colours the globe uses.
 */
function renderComparisonOptions(firstId, query = "") {
  const needle = query.trim().toLowerCase();
  pickerOptions = allQuakes
    .filter((quake) => quake.id !== firstId)
    .filter((quake) => !needle || quake.place.toLowerCase().includes(needle))
    .sort((a, b) => b.mag - a.mag || b.time - a.time)
    .slice(0, PICKER_LIMIT);

  dom.compareOptions.replaceChildren(
    ...pickerOptions.map((quake, index) => {
      const option = document.createElement("li");
      option.id = `compareOption-${quake.id}`;
      option.dataset.id = quake.id;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.style.setProperty("--option-color", `#${comparisonColor(quake).getHexString()}`);

      const mag = document.createElement("span");
      mag.className = "compare-picker__mag";
      mag.textContent = `M ${quake.mag.toFixed(1)}`;
      const place = document.createElement("span");
      place.className = "compare-picker__place";
      place.textContent = quake.place;
      place.title = quake.place;
      const meta = document.createElement("small");
      meta.textContent = `${relativeTime(quake.time)} · ${formatDepth(quake.depth)} deep`;

      option.append(mag, place, meta);
      option.addEventListener("click", () => completeComparison(quake));
      option.addEventListener("pointerenter", () => setPickerActive(index, { scroll: false }));
      return option;
    })
  );
  dom.compareEmpty.hidden = pickerOptions.length > 0;
  setPickerActive(pickerOptions.length ? 0 : -1);
}

function setPickerActive(index, { scroll = true } = {}) {
  pickerActive = index;
  const items = dom.compareOptions.children;
  for (let i = 0; i < items.length; i += 1) {
    const isActive = i === index;
    items[i].classList.toggle("is-active", isActive);
    items[i].setAttribute("aria-selected", isActive ? "true" : "false");
    if (isActive && scroll) items[i].scrollIntoView({ block: "nearest" });
  }
  const active = index >= 0 ? items[index]?.id || "" : "";
  if (active) dom.compareSearch.setAttribute("aria-activedescendant", active);
  else dom.compareSearch.removeAttribute("aria-activedescendant");
}

function pickerOpen() {
  return !dom.compareMenu.hidden;
}

function openPicker() {
  if (pickerOpen()) return;
  dom.compareSearch.value = "";
  renderComparisonOptions(compareFirstId);
  dom.compareMenu.hidden = false;
  dom.compareSelect.setAttribute("aria-expanded", "true");
  dom.compareSearch.setAttribute("aria-expanded", "true");
  dom.compareSearch.focus();
}

function closePicker({ restoreFocus = false } = {}) {
  if (!pickerOpen()) return;
  dom.compareMenu.hidden = true;
  dom.compareSelect.setAttribute("aria-expanded", "false");
  dom.compareSearch.setAttribute("aria-expanded", "false");
  if (restoreFocus) dom.compareSelect.focus();
}

function movePickerActive(step) {
  if (!pickerOptions.length) return;
  const next = (pickerActive + step + pickerOptions.length) % pickerOptions.length;
  setPickerActive(next);
}

function bindComparePicker() {
  dom.compareSelect.addEventListener("click", () => (pickerOpen() ? closePicker() : openPicker()));
  dom.compareSelect.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    openPicker();
  });

  dom.compareSearch.addEventListener("input", () => {
    renderComparisonOptions(compareFirstId, dom.compareSearch.value);
  });

  dom.comparePicker.addEventListener("keydown", (event) => {
    if (!pickerOpen()) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePicker({ restoreFocus: true });
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      movePickerActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      movePickerActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setPickerActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setPickerActive(pickerOptions.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const quake = pickerOptions[pickerActive];
      if (quake) completeComparison(quake);
    } else if (event.key === "Tab") {
      closePicker();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (!pickerOpen() || dom.comparePicker.contains(event.target)) return;
    closePicker();
  });
}

/**
 * Where the compared pair should sit on screen, in normalised device
 * coordinates, so the panel does not cover the markers it describes.
 */
function comparisonFraming() {
  if (dom.comparison.hidden) return null;
  const rect = dom.comparison.getBoundingClientRect();
  if (!rect.width) return null;
  if (rect.width > window.innerWidth * 0.7) {
    if (rect.top < 200) return null;
    return { x: 0, y: Math.min(0.42, 1 - rect.top / window.innerHeight) };
  }
  return { x: Math.max(-0.38, (rect.left / window.innerWidth) - 1), y: 0 };
}

/** Floating pills that name each compared point directly on the globe. */
function updateCompareTag(element, quake, obstacles) {
  if (!quake?.vec || !globe) {
    element.hidden = true;
    return;
  }
  const facing = quake.vec.clone().normalize().dot(globe.camera.position.clone().normalize());
  if (facing < 0.18) {
    element.hidden = true;
    return;
  }
  const { x, y } = globe.project(quake.vec);
  const hidden = obstacles.some(
    (rect) => x > rect.left - 12 && x < rect.right + 12 && y > rect.top - 40 && y < rect.bottom + 12
  );
  if (hidden) {
    element.hidden = true;
    return;
  }
  element.hidden = false;
  element.style.left = `${Math.round(x)}px`;
  element.style.top = `${Math.round(y)}px`;
  element.style.opacity = String(Math.min(1, (facing - 0.18) / 0.16));

  // Keep the pill itself off the panel even when its anchor point is clear.
  const half = element.offsetWidth / 2;
  const blocking = obstacles.filter((rect) => y > rect.top - 40 && y < rect.bottom + 12);
  const limitRight = Math.min(
    window.innerWidth - 10,
    ...blocking.filter((rect) => rect.left > x).map((rect) => rect.left - 10)
  );
  const limitLeft = Math.max(10, ...blocking.filter((rect) => rect.right < x).map((rect) => rect.right + 10));
  const nudge = Math.min(0, limitRight - (x + half)) + Math.max(0, limitLeft - (x - half));
  element.style.setProperty("--tag-nudge", `${Math.round(nudge)}px`);
}

function compareTagsFrame() {
  if (!compareFirstId) return;
  compareTagFrame = requestAnimationFrame(compareTagsFrame);
  const obstacles = [];
  if (!dom.comparison.hidden) obstacles.push(dom.comparison.getBoundingClientRect());
  if (!dom.comparePrompt.hidden) obstacles.push(dom.comparePrompt.getBoundingClientRect());
  if (pickerOpen()) obstacles.push(dom.compareMenu.getBoundingClientRect());
  updateCompareTag(dom.compareTagFirst, quakeById(compareFirstId), obstacles);
  updateCompareTag(dom.compareTagSecond, quakeById(compareSecondId), obstacles);
}

function renderCompareTags() {
  const write = (element, quake, ordinal) => {
    if (!quake) {
      element.hidden = true;
      return;
    }
    element.style.setProperty("--tag-color", `#${comparisonColor(quake).getHexString()}`);
    element.title = quake.place;
    element.querySelector(".compare-tag__ordinal").textContent = String(ordinal);
    element.querySelector(".compare-tag__name").textContent = shortPlace(quake.place, 26);
    element.querySelector(".compare-tag__mag").textContent = `M ${quake.mag.toFixed(1)}`;
  };
  write(dom.compareTagFirst, quakeById(compareFirstId), 1);
  write(dom.compareTagSecond, quakeById(compareSecondId), 2);
  if (!compareTagFrame && compareFirstId) compareTagsFrame();
}

function stopCompareTags() {
  if (compareTagFrame) cancelAnimationFrame(compareTagFrame);
  compareTagFrame = 0;
  dom.compareTagFirst.hidden = true;
  dom.compareTagSecond.hidden = true;
}

function refreshComparisonAfterDataChange() {
  if (!compareFirstId) return;
  const first = quakeById(compareFirstId);
  const second = quakeById(compareSecondId);
  if (!first) {
    clearComparison({ sync: false });
    return;
  }

  dom.comparePromptPlace.textContent = first.place;
  dom.comparePromptPlace.title = first.place;
  if (compareSecondId && !second) {
    compareSecondId = null;
    syncUrl("replace", true);
  }
  if (second) {
    dom.comparePrompt.hidden = true;
    dom.comparison.hidden = false;
    document.body.classList.remove("is-compare-selecting");
    document.body.classList.add("is-comparing");
    renderComparison();
  } else {
    renderComparisonOptions(first.id, pickerOpen() ? dom.compareSearch.value : "");
    dom.comparePrompt.hidden = false;
    dom.comparison.hidden = true;
    document.body.classList.add("is-compare-selecting");
    document.body.classList.remove("is-comparing");
  }
  globe.setComparison(first, second, { focus: false });
  renderCompareTags();
}

function renderComparison() {
  const first = quakeById(compareFirstId);
  const second = quakeById(compareSecondId);
  if (!first || !second) return false;

  const firstQuality = solutionQuality.get(first.id) || null;
  const secondQuality = solutionQuality.get(second.id) || null;
  const comparison = compareEvents(first, second, { firstQuality, secondQuality });
  loadComparisonQuality(first, second);
  const firstColor = comparisonColor(first);
  const secondColor = comparisonColor(second);
  dom.comparison.style.setProperty("--compare-a", `#${firstColor.getHexString()}`);
  dom.comparison.style.setProperty("--compare-b", `#${secondColor.getHexString()}`);
  dom.compareMagA.textContent = `M ${first.mag.toFixed(1)}`;
  dom.compareMagB.textContent = `M ${second.mag.toFixed(1)}`;
  dom.comparePlaceA.textContent = first.place;
  dom.comparePlaceB.textContent = second.place;
  dom.compareMetaA.textContent = comparisonMeta(first, firstQuality, comparison.first);
  dom.compareMetaB.textContent = comparisonMeta(second, secondQuality, comparison.second);

  dom.compareMagnitudeValueA.textContent = `M ${first.mag.toFixed(1)}`;
  dom.compareMagnitudeValueB.textContent = `M ${second.mag.toFixed(1)}`;
  setComparisonBar(dom.compareMagnitudeBarA, first.mag / 8);
  setComparisonBar(dom.compareMagnitudeBarB, second.mag / 8);

  dom.compareDepthValueA.textContent = depthChartValue(first, firstQuality);
  dom.compareDepthValueB.textContent = depthChartValue(second, secondQuality);
  const deepest = Math.max(
    Number.isFinite(first.depth) ? first.depth : 0,
    Number.isFinite(second.depth) ? second.depth : 0
  );
  const depthScale = deepest <= 20
    ? 20
    : deepest <= 70
      ? 70
      : Math.ceil(deepest / 100) * 100;
  dom.compareDepthAxisMid.textContent = `${Math.round(depthScale / 2)} km`;
  dom.compareDepthAxisEnd.textContent = `${depthScale} km`;
  setComparisonBar(dom.compareDepthBarA, Number.isFinite(first.depth) ? first.depth / depthScale : 0);
  setComparisonBar(dom.compareDepthBarB, Number.isFinite(second.depth) ? second.depth / depthScale : 0);

  dom.compareIntensityValueA.textContent = `${comparison.first.intensity.value.toFixed(1)} / 10`;
  dom.compareIntensityValueB.textContent = `${comparison.second.intensity.value.toFixed(1)} / 10`;
  setComparisonBar(dom.compareIntensityBarA, comparison.first.intensity.value / 10);
  setComparisonBar(dom.compareIntensityBarB, comparison.second.intensity.value / 10);

  dom.compareMagnitudeAnswer.textContent = comparison.magnitudeAnswer;
  dom.compareDepthAnswer.textContent = comparison.depthAnswer;
  dom.compareDistance.textContent = comparison.distance;
  dom.compareTime.textContent = comparison.time;
  dom.compareFocusA.setAttribute("aria-label", `Show the first event, ${first.place}, on the globe`);
  dom.compareFocusB.setAttribute("aria-label", `Show the second event, ${second.place}, on the globe`);

  for (const element of dom.compareChartNames) {
    const quake = element.dataset.compareName === "first" ? first : second;
    element.textContent = chartLabel(quake.place);
    element.title = quake.place;
  }
  renderCompareTags();
  return true;
}

function clearComparison({ sync = true } = {}) {
  compareFirstId = null;
  compareSecondId = null;
  closePicker();
  stopCompareTags();
  dom.comparePrompt.hidden = true;
  dom.comparison.hidden = true;
  document.body.classList.remove("is-compare-selecting", "is-comparing");
  globe?.clearComparison();
  globe?.clearFocus();
  if (globe) globe.controls.autoRotate = true;
  if (sync) syncUrl("replace", true);
}

function startComparison(quake, { sync = true } = {}) {
  if (!quake) return;
  story?.stop();
  stopTimeline();
  closeEventCard({ sync: false });
  closeSequenceCard();
  clearCountryNavigation({ sync: false });
  selectedEventId = null;
  selectedCountryCode = null;
  compareFirstId = quake.id;
  compareSecondId = null;
  dom.comparePromptPlace.textContent = quake.place;
  dom.comparePromptPlace.title = quake.place;
  dom.comparePromptHelp.textContent = "Pick the second earthquake on the globe, or search the list.";
  dom.compareSelectValue.textContent = "Search the list";
  renderComparisonOptions(quake.id);
  dom.comparePrompt.hidden = false;
  dom.comparison.hidden = true;
  document.body.classList.add("is-compare-selecting");
  document.body.classList.remove("is-comparing");
  globe.clearFocus();
  globe.setComparison(quake);
  renderCompareTags();
  if (sync) syncUrl("push", true);
}

function completeComparison(quake, { sync = true } = {}) {
  const first = quakeById(compareFirstId);
  if (!first || !quake) return;
  if (quake.id === first.id) {
    dom.comparePromptHelp.textContent = "That is already the first event. Pick a different earthquake.";
    return;
  }

  const replacing = Boolean(compareSecondId);
  const selectedFromList = dom.comparePicker.contains(document.activeElement);
  closePicker();
  compareSecondId = quake.id;
  selectedEventId = null;
  dom.comparePrompt.hidden = true;
  dom.comparison.hidden = false;
  dom.comparison.scrollTop = 0;
  document.body.classList.remove("is-compare-selecting");
  document.body.classList.add("is-comparing");
  renderComparison();
  globe.clearFocus();
  globe.setComparison(first, quake, { framing: comparisonFraming() });
  if (selectedFromList) dom.comparisonClose.focus();
  if (sync) syncUrl(replacing ? "replace" : "push", true);
}

function chooseAnotherSecond({ sync = true } = {}) {
  const first = quakeById(compareFirstId);
  if (!first) {
    clearComparison({ sync });
    return;
  }
  compareSecondId = null;
  dom.comparePromptPlace.textContent = first.place;
  dom.comparePromptPlace.title = first.place;
  dom.comparePromptHelp.textContent = "Pick the second earthquake on the globe, or search the list.";
  dom.compareSelectValue.textContent = "Search the list";
  renderComparisonOptions(first.id);
  dom.comparePrompt.hidden = false;
  dom.comparison.hidden = true;
  document.body.classList.add("is-compare-selecting");
  document.body.classList.remove("is-comparing");
  globe.clearFocus();
  globe.setComparison(first);
  renderCompareTags();
  if (sync) syncUrl("push", true);
}

function swapComparison() {
  if (!compareFirstId || !compareSecondId) return;
  [compareFirstId, compareSecondId] = [compareSecondId, compareFirstId];
  const first = quakeById(compareFirstId);
  const second = quakeById(compareSecondId);
  if (!first || !second) return;
  renderComparison();
  globe.clearFocus();
  globe.setComparison(first, second, { framing: comparisonFraming() });
  syncUrl("replace", true);
}

function focusComparedEvent(id) {
  const quake = quakeById(id);
  if (!quake) return;
  globe.clearFocus();
  globe.focusOn(quake, {
    distanceScale: 0.7,
    duration: 1200,
    fov: 36,
    framing: comparisonFraming(),
  });
}

function chooseEvent(quake) {
  if (compareFirstId) completeComparison(quake);
  else showEventCard(quake);
}

function showEventCard(quake, { sync = true, sound = true, focus = true } = {}) {
  if (!quake) return;
  if (compareFirstId) clearComparison({ sync: false });
  window.clearTimeout(eventCloseTimer);
  dom.tooltip.hidden = true;
  closeSequenceCard();
  clearCountryNavigation({ sync: false });
  selectedEventId = quake.id;
  selectedCountryCode = null;
  const color = colorMode === "depth" ? depthColor(quake.depth) : magColor(quake.mag);
  dom.eventCard.style.setProperty("--event-color", `#${color.getHexString()}`);
  dom.eventMagnitude.textContent = quake.mag.toFixed(1);
  dom.eventPlace.textContent = quake.place;
  dom.eventDepth.textContent = quake.depth === null ? "Unknown" : `${quake.depth.toFixed(1)} km`;
  renderEventQuality(quake, solutionQuality.get(quake.id) || null);
  const stamp = new Date(quake.time).toLocaleString([], {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
  dom.eventTime.textContent = `${stamp} · ${localSolarTime(quake.lon, quake.time)} local`;
  dom.eventCoords.textContent = `${Math.abs(quake.lat).toFixed(2)}°${quake.lat >= 0 ? "N" : "S"}, ${Math.abs(quake.lon).toFixed(2)}°${quake.lon >= 0 ? "E" : "W"}`;
  const intensity = resolveIntensity(quake);
  const source = intensitySource(intensity.source);
  dom.eventIntensity.textContent = `${intensity.value.toFixed(1)} · ${intensityLabel(intensity.value)}`;
  dom.eventFelt.textContent = quake.felt === null ? "Not reported" : quake.felt.toLocaleString();
  dom.eventIntensitySource.textContent = source.label;
  dom.eventIntensityCaveat.textContent = intensity.estimated
    ? "No USGS CDI or ShakeMap MMI is available. This is Terra’s conservative magnitude-and-depth estimate, not observed shaking."
    : source.detail;
  dom.eventLink.href = quake.url || "#";
  dom.eventCard.classList.remove("is-closing");
  dom.eventCard.hidden = false;
  loadEventHistory(quake);
  globe.setSoloFocus(quake);
  if (focus) globe.focusOn(quake);
  if (sound) sonifier.playEvent(quake, { preview: true, emphasis: 1.15 });
  if (sync) syncUrl("push", true);
}

function closeEventCard({ sync = true } = {}) {
  eventHistoryToken += 1;
  selectedEventId = null;
  if (dom.eventCard.hidden) {
    if (sync) syncUrl();
    return;
  }
  dom.eventCard.classList.add("is-closing");
  globe.clearFocus();
  window.clearTimeout(eventCloseTimer);
  eventCloseTimer = window.setTimeout(() => {
    dom.eventCard.hidden = true;
    dom.eventCard.classList.remove("is-closing");
  }, 260);
  if (sync) syncUrl();
}

function sequenceDuration(sequence) {
  const hours = Math.max(1, Math.round((sequence.endTime - sequence.startTime) / 3_600_000));
  return hours >= 48 ? `${(hours / 24).toFixed(1)} days` : `${hours} hours`;
}

function showSequenceCard(sequence) {
  if (!sequence) return;
  dom.tooltip.hidden = true;
  closeEventCard({ sync: false });
  clearComparison({ sync: false });
  clearCountryNavigation({ sync: false });
  selectedSequence = sequence;
  selectedEventId = null;
  selectedCountryCode = null;
  const color = magColor(sequence.mainshock.mag);
  dom.sequenceCard.style.setProperty("--event-color", `#${color.getHexString()}`);
  dom.sequenceCount.textContent = String(sequence.count);
  dom.sequenceCount.setAttribute("aria-label", `${sequence.count} events`);
  dom.sequencePlace.textContent = sequence.mainshock.place;
  dom.sequenceMagnitude.textContent = `M ${sequence.mainshock.mag.toFixed(1)}`;
  dom.sequenceRadius.textContent = `${Math.round(sequence.radiusKm)} km`;
  dom.sequenceDuration.textContent = sequenceDuration(sequence);
  dom.sequenceCard.hidden = false;
  globe.focusOn(sequence.mainshock, { distanceScale: 0.68, duration: 1700, fov: 36 });
  sonifier.playSequence(sequence);
  syncUrl();
}

function closeSequenceCard() {
  if (!dom.sequenceCard) return;
  if (selectedSequence) globe.clearFocus();
  selectedSequence = null;
  dom.sequenceCard.hidden = true;
}

function bindHover() {
  const ndc = { x: 0, y: 0 };
  let hovered = null;
  let hoveredSequence = null;

  dom.canvas.addEventListener("pointermove", (e) => {
    ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;

    const quakeHit = globe.pick(ndc);
    const sequenceHit = globe.pickSequence(ndc);
    // Sequence halos are deliberately larger than event points; when both hit,
    // open the sequence first and let its card provide the mainshock drill-down.
    const hit = sequenceHit || quakeHit;
    hovered = hit;
    hoveredSequence = sequenceHit;
    dom.canvas.classList.toggle("is-over-marker", Boolean(hit));

    if (!hit) {
      dom.tooltip.hidden = true;
      return;
    }

    const quake = hoveredSequence?.mainshock || hit;
    dom.tipMag.textContent = hoveredSequence
      ? `${hoveredSequence.count} event sequence`
      : `M ${quake.mag.toFixed(1)}`;
    dom.tipMag.style.color = `#${magColor(quake.mag).getHexString()}`;
    dom.tipPlace.textContent = quake.place;
    if (hoveredSequence) {
      dom.tipMeta.textContent = `Probable sequence · M ${quake.mag.toFixed(1)} mainshock · ${Math.round(hoveredSequence.radiusKm)} km radius`;
      dom.tooltip.hidden = false;
      dom.tooltip.style.left = `${e.clientX}px`;
      dom.tooltip.style.top = `${e.clientY}px`;
      return;
    }
    const depth = quake.depth === null ? "depth unknown" : `${formatDepth(quake.depth)} deep`;
    const intensity = resolveIntensity(quake);
    const feltMeta = feltEnabled
      ? ` · intensity ${intensity.value.toFixed(1)} (${intensity.source === "estimate" ? "Terra estimate" : intensity.source.toUpperCase()})`
      : "";
    dom.tipMeta.textContent = `${relativeTime(quake.time)} · ${depth}${feltMeta}${quake.tsunami ? " · tsunami flag" : ""}`;

    dom.tooltip.hidden = false;
    dom.tooltip.style.left = `${e.clientX}px`;
    dom.tooltip.style.top = `${e.clientY}px`;
  });

  dom.canvas.addEventListener("pointerleave", () => {
    dom.tooltip.hidden = true;
    dom.canvas.classList.remove("is-over-marker");
  });

  dom.canvas.addEventListener("pointerdown", () => {
    if (intro && !intro.finished) return;
    dom.canvas.classList.add("is-dragging");
    globe.controls.autoRotate = false;
  });
  window.addEventListener("pointerup", () => dom.canvas.classList.remove("is-dragging"));

  dom.canvas.addEventListener("click", () => {
    if (story?.active) return;
    if (compareFirstId) {
      const quake = hoveredSequence?.mainshock || hovered;
      if (quake) chooseEvent(quake);
    } else if (hoveredSequence) {
      showSequenceCard(hoveredSequence);
    } else if (hovered) {
      showEventCard(hovered);
    }
  });

  dom.eventClose.addEventListener("click", closeEventCard);
  dom.eventCompare.addEventListener("click", () => {
    const quake = quakeById(selectedEventId);
    if (quake) {
      startComparison(quake);
      window.setTimeout(() => dom.compareSelect.focus(), 280);
    }
  });
  bindComparePicker();
  dom.compareCancel.addEventListener("click", () => clearComparison());
  dom.comparisonClose.addEventListener("click", () => clearComparison());
  dom.compareFocusA.addEventListener("click", () => focusComparedEvent(compareFirstId));
  dom.compareFocusB.addEventListener("click", () => focusComparedEvent(compareSecondId));
  dom.compareSwap.addEventListener("click", swapComparison);
  dom.compareRestart.addEventListener("click", () => chooseAnotherSecond());
  dom.sequenceClose.addEventListener("click", closeSequenceCard);
  dom.sequenceFocus.addEventListener("click", () => {
    if (selectedSequence) chooseEvent(selectedSequence.mainshock);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    // An open HUD panel owns Escape first; that handler lives in bindFilters.
    if (!dom.filterPanel.hidden || !dom.layersPanel.hidden || !dom.sharePanel.hidden) return;
    if (story?.active) story.stop();
    else if (compareFirstId) clearComparison();
    else if (!dom.sequenceCard.hidden) closeSequenceCard();
    else closeEventCard();
  });
}

function applyUrlControls(state) {
  feed = state.feed;
  filters.minMagnitude = state.minMagnitude;
  filters.depth = state.depth;
  filters.tsunami = state.tsunamiOnly;
  colorMode = state.colorMode;
  platesEnabled = state.plates;
  sunEnabled = state.sunlight;
  sequencesEnabled = state.sequences;
  feltEnabled = state.felt;

  for (const button of dom.ranges.querySelectorAll(".range")) {
    button.classList.toggle("is-active", button.dataset.feed === feed);
  }
  for (const button of dom.magnitudeFilters.querySelectorAll(".filter-chip")) {
    const selected = Number(button.dataset.value) === filters.minMagnitude;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  for (const button of dom.depthFilters.querySelectorAll(".filter-chip")) {
    const selected = button.dataset.value === filters.depth;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  dom.tsunamiFilter.checked = filters.tsunami;
  for (const chip of dom.colorModes.querySelectorAll(".filter-chip")) {
    const selected = chip.dataset.mode === colorMode;
    chip.classList.toggle("is-active", selected);
    chip.setAttribute("aria-pressed", String(selected));
  }
  dom.plateToggle.checked = platesEnabled;
  dom.sunToggle.checked = sunEnabled;
  dom.sequenceToggle.checked = sequencesEnabled;
  dom.feltToggle.checked = feltEnabled;

  if (globe) {
    globe.setColorMode(colorMode);
    globe.setPlatesVisible(platesEnabled);
    globe.setNightMode(sunEnabled);
    globe.setSequencesVisible(sequencesEnabled);
    globe.setFeltVisible(feltEnabled);
  }
  buildLegend();
  refreshLayerBadge();
}

async function restoreUrlState(state) {
  restoringUrl = true;
  window.clearTimeout(urlSyncTimer);
  const previousFeed = feed;
  stopTimeline();
  story?.stop();
  closeEventCard({ sync: false });
  clearComparison({ sync: false });
  closeSequenceCard();
  clearCountryNavigation({ sync: false });
  selectedCountryCode = null;
  selectedEventId = null;
  applyUrlControls(state);

  const loaded = previousFeed !== state.feed
    ? await load(state.feed, { timeline: state.timeline, sync: false })
    : (applyFilters({ timeline: state.timeline, sync: false }), true);

  if (loaded) {
    const event = state.event && allQuakes.find((quake) => quake.id === state.event);
    const compareFirst = state.compare && allQuakes.find((quake) => quake.id === state.compare);
    const country = state.country && COUNTRIES.find((item) => item.code === state.country);
    if (compareFirst) {
      startComparison(compareFirst, { sync: false });
      if (event && event.id !== compareFirst.id) completeComparison(event, { sync: false });
    } else if (event) showEventCard(event, { sync: false, sound: false });
    else if (country) selectCountry(country, { sync: false, duration: REDUCED_MOTION ? 1 : 1500 });
  }
  restoringUrl = false;
}

function bindUrlNavigation() {
  window.addEventListener("popstate", () => {
    restoreUrlState(readUrlState()).catch((error) => console.error("[terra] URL restoration failed", error));
  });
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, tick.last ? (now - tick.last) / 1000 : 0.016);

  if (intro && !intro.finished) intro.update(dt);
  if (story?.active) story.update(dt);
  updateSun();

  if (timelinePlaying) {
    setTimeline(timelineProgress + dt / 18);
    if (timelineProgress >= 1) stopTimeline();
  }

  if (tick.last) {
    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.5) {
      dom.fpsText.textContent = `${Math.round(fpsFrames / fpsAccum)} fps`;
      fpsAccum = 0;
      fpsFrames = 0;
    }
  }
  tick.last = now;

  globe.render();
}

async function init() {
  dom.retryBtn.addEventListener("click", () => window.location.reload());
  const gl = document.createElement("canvas").getContext("webgl2") ||
             document.createElement("canvas").getContext("webgl");
  if (!gl) {
    showFailure("WebGL is not available", "This globe renders with WebGL. The browser reports no WebGL context, which usually means hardware acceleration is disabled.");
    return;
  }

  buildLegend();
  setBootStage(12, "Entering orbit");

  try {
    globe = new Globe(dom.canvas);
  } catch (err) {
    showFailure("Could not start the renderer", err.message);
    return;
  }

  applyUrlControls(initialUrlState);
  updateSun();

  // The intro owns the camera from the very first frame, so start it before any
  // asset work and run the render loop immediately: the loader *is* the scene.
  if (!REDUCED_MOTION) intro = new CinematicIntro(globe);
  requestAnimationFrame(tick);
  document.body.classList.add("is-launching");

  const skip = () => intro && !intro.finished && intro.skip();
  window.addEventListener("pointerdown", skip, { once: true });
  window.addEventListener("keydown", skip, { once: true });

  setBootStage(38, "Reconstructing surface");
  try {
    await globe.buildLandDots("./assets/earth-water.png", "./assets/earth-night.png");
  } catch (err) {
    console.error("[terra]", err);
    showFailure("Could not load the land mask", `${err.message}. Serve this folder over HTTP rather than opening the file directly.`);
    return;
  }

  setBootStage(67, "Tracing tectonic systems");
  try {
    await globe.loadPlateBoundaries("./assets/plate-boundaries.geojson");
  } catch (err) {
    // Plate context is an enhancement; live seismic data should still work.
    console.warn("[terra] plate boundaries unavailable", err);
    dom.plateToggle.classList.remove("is-active");
    dom.plateToggle.setAttribute("aria-pressed", "false");
  }
  try {
    countryBorderData = await globe.loadCountryBorders("./assets/country-borders.json");
  } catch (err) {
    // Country search can still fly to a centroid when outline data is absent.
    console.warn("[terra] country borders unavailable", err);
  }

  window.terra = { globe, intro, story: () => story, reload: () => load(feed) };

  setBootStage(88, "Acquiring seismic signal");
  bindRanges();
  bindToolbar();
  bindTimeline();
  bindHover();
  bindStory();
  bindFilters();
  bindUrlNavigation();

  const loaded = await load(feed, { timeline: initialUrlState.timeline, sync: false });
  if (!loaded) return;

  setBootStage(100, "Signal acquired");

  if (intro) {
    intro.release();
    setBootStage(100, "Orbital insertion");
    await whenIntroFinished();
  } else {
    globe.setAssemble(1);
    globe.setSurface(1);
    globe.setDataReveal(1);
  }

  const initialEvent = initialUrlState.event &&
    allQuakes.find((quake) => quake.id === initialUrlState.event);
  const initialCompare = initialUrlState.compare &&
    allQuakes.find((quake) => quake.id === initialUrlState.compare);
  const initialCountry = initialUrlState.country &&
    COUNTRIES.find((country) => country.code === initialUrlState.country);
  if (initialCompare) {
    startComparison(initialCompare, { sync: false });
    if (initialEvent && initialEvent.id !== initialCompare.id) {
      completeComparison(initialEvent, { sync: false });
    }
  } else if (initialEvent) showEventCard(initialEvent, { sync: false, sound: false });
  else if (initialCountry) {
    selectCountry(initialCountry, { sync: false, duration: REDUCED_MOTION ? 1 : 1800 });
  }

  document.body.classList.remove("is-launching");
  document.body.classList.add("is-ready");
  dom.boot.classList.add("is-done");
  dom.boot.setAttribute("aria-hidden", "true");
  window.setTimeout(() => {
    if (dom.boot.classList.contains("is-done")) dom.boot.hidden = true;
  }, 1200);
  scheduleRefresh();
}

init();
