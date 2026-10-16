import { distanceKm } from "./geo.js";
import { intensityLabel, resolveIntensity } from "./intensity.js";

/**
 * Turns "126 km NNE of Teluknaga, Indonesia" into "Teluknaga, Indonesia" so the
 * two events can be named by place instead of by an index the reader has to
 * memorise. Full names are retained so the interface can wrap them or expose
 * them in a tooltip rather than replacing information with three dots.
 */
export function shortPlace(place, limit = 30) {
  if (!place) return "Unknown location";
  const trimmed = place.replace(/^\d+(\.\d+)?\s*km\s+[NSEW]{1,3}\s+of\s+/i, "").trim();
  const name = trimmed || place;
  if (name.length <= limit) return name;
  const settlement = name.split(",")[0].trim();
  return settlement.length <= limit ? settlement : name;
}

function eventName(number, quake) {
  return quake?.place ? `${shortPlace(quake.place)}, the ${number === 1 ? "first" : "second"} event` : `Event ${number}`;
}

function formatRatio(value) {
  if (value >= 100_000) return `${(Math.round(value / 10_000) * 10_000).toLocaleString()} times`;
  if (value >= 1000) return `${(Math.round(value / 100) * 100).toLocaleString()} times`;
  if (value >= 10) return `${value.toFixed(0)} times`;
  return `${value.toFixed(1)} times`;
}

/**
 * Depths arrive with one decimal, so rounding everything to whole kilometres
 * turns 4.3 km into "4 km" and makes two different events read as identical.
 * Shallow events keep the decimal; below that the precision is not meaningful.
 */
export function formatDepth(km) {
  if (!Number.isFinite(km)) return "Unknown";
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

function formatDistance(km) {
  if (km >= 1000) return `${Math.round(km / 10) * 10} km`;
  return `${Math.round(km)} km`;
}

function formatDuration(ms) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.round(ms / 3_600_000);
  if (hours < 48) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(ms / 86_400_000);
  if (days < 60) return `${days} days`;
  const months = Math.round(days / 30.44);
  return `${months} ${months === 1 ? "month" : "months"}`;
}

function readableIntensity(quake) {
  const intensity = resolveIntensity(quake);
  const word = intensityLabel(intensity.value).split("·").pop().trim();
  return {
    label: `${word.charAt(0).toUpperCase()}${word.slice(1)} shaking`,
    value: intensity.value,
  };
}

/**
 * `firstQuality` and `secondQuality` are USGS origin solutions when they have
 * loaded. Without them the prose stays descriptive and makes no claim about how
 * the depths were determined.
 */
export function compareEvents(first, second, { firstQuality = null, secondQuality = null } = {}) {
  const firstName = shortPlace(first.place, 44);
  const secondName = shortPlace(second.place, 44);
  const magnitudeDifference = Math.abs(first.mag - second.mag);
  const stronger = first.mag > second.mag ? 1 : second.mag > first.mag ? 2 : null;
  const energyRatio = Math.pow(10, 1.5 * magnitudeDifference);
  const firstMagnitude = first.mag.toFixed(1);
  const secondMagnitude = second.mag.toFixed(1);

  let magnitudeAnswer;
  if (!stronger || magnitudeDifference < 0.05) {
    magnitudeAnswer =
      `Both events are M ${firstMagnitude}, so they released roughly the same amount of seismic energy.`;
  } else {
    const strongName = stronger === 1 ? firstName : secondName;
    const weakName = stronger === 1 ? secondName : firstName;
    magnitudeAnswer =
      `${strongName} (M ${stronger === 1 ? firstMagnitude : secondMagnitude}) is ` +
      `${magnitudeDifference.toFixed(1)} points stronger than ${weakName} ` +
      `(M ${stronger === 1 ? secondMagnitude : firstMagnitude}), which means it released about ` +
      `${formatRatio(energyRatio)} more seismic energy.`;
  }

  // mb, ML and Mww are separate scales; USGS does not treat them as directly
  // interchangeable, so the energy figure gets a caveat when they differ.
  const firstScale = firstQuality?.magType || first.magType || null;
  const secondScale = secondQuality?.magType || second.magType || null;
  if (firstScale && secondScale && firstScale.toLowerCase() !== secondScale.toLowerCase()) {
    magnitudeAnswer +=
      ` USGS measured them on different scales (${firstScale} and ${secondScale}), so read the energy figure as an approximation.`;
  }

  const firstDepth = Number.isFinite(first.depth) ? first.depth : null;
  const secondDepth = Number.isFinite(second.depth) ? second.depth : null;
  const fixedDepths = [firstQuality, secondQuality].filter((quality) => quality?.depthFixed).length;
  const assumedNote = fixedDepths === 2
    ? " Neither depth was measured. The recordings could not determine them, so USGS used standard estimates. Treat both depths as unknown rather than equal."
    : fixedDepths === 1
      ? ` The depth for ${firstQuality?.depthFixed ? firstName : secondName} is a standard USGS estimate rather than a measured value, so the difference is less certain than it looks.`
      : "";

  let depthAnswer;
  if (firstDepth === null || secondDepth === null) {
    depthAnswer = "A confirmed depth is not available for both earthquakes, so this comparison cannot be made.";
  } else {
    const difference = Math.abs(firstDepth - secondDepth);
    // Compare what the reader sees, so the sentence can never round two
    // different numbers into the same one and then call them different.
    const shownFirst = formatDepth(firstDepth);
    const shownSecond = formatDepth(secondDepth);
    if (shownFirst === shownSecond) {
      depthAnswer = `Both events are ${shownFirst} deep, so neither was closer to the surface.${assumedNote}`;
    } else if (difference < 1) {
      depthAnswer =
        `${firstName} is ${shownFirst} deep and ${secondName} is ${shownSecond} deep, ` +
        `a difference of under a kilometre.${assumedNote}`;
    } else {
      const shallowFirst = firstDepth < secondDepth;
      const shallowName = shallowFirst ? firstName : secondName;
      const deepName = shallowFirst ? secondName : firstName;
      const shallowDepth = shallowFirst ? shownFirst : shownSecond;
      const deepDepth = shallowFirst ? shownSecond : shownFirst;
      depthAnswer =
        `${shallowName} sits closer to the surface at ${shallowDepth}, against ` +
        `${deepDepth} for ${deepName} — a ${formatDepth(difference)} difference. ` +
        `Shallower events often shake the surface harder, but depth is not the only factor.${assumedNote}`;
    }
  }

  return {
    depthAnswer,
    distance: formatDistance(distanceKm(first.lat, first.lon, second.lat, second.lon)),
    first: {
      accessibleName: eventName(1, first),
      intensity: readableIntensity(first),
    },
    magnitudeAnswer,
    second: {
      accessibleName: eventName(2, second),
      intensity: readableIntensity(second),
    },
    time: formatDuration(Math.abs(first.time - second.time)),
  };
}
