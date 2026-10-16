/**
 * Where the sun is, for a given instant.
 *
 * Low-precision solar position (the NOAA/Astronomical Almanac approximation),
 * good to roughly 0.01° — far tighter than a terminator drawn in screen pixels
 * needs, and it avoids pulling in an ephemeris library.
 */

const DEG = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
const DAY_MS = 86_400_000;

/**
 * Latitude and longitude of the point where the sun is directly overhead.
 * @param {number|Date} when Milliseconds since epoch, or a Date.
 * @returns {{lat: number, lon: number}} Degrees.
 */
export function subsolarPoint(when = Date.now()) {
  const ms = when instanceof Date ? when.getTime() : when;
  const n = (ms - J2000) / DAY_MS;

  const meanLongitude = (280.46 + 0.9856474 * n) * DEG;
  const meanAnomaly = (357.528 + 0.9856003 * n) * DEG;
  // Equation of centre: the orbit is an ellipse, so the true sun runs ahead of
  // or behind the mean sun by up to about two degrees.
  const eclipticLongitude = meanLongitude + (1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * DEG;
  const obliquity = (23.439 - 0.0000004 * n) * DEG;

  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLongitude),
    Math.cos(eclipticLongitude)
  );

  // Greenwich mean sidereal time tells us how far the Earth has turned under it.
  const gmstHours = 18.697374558 + 24.06570982441908 * n;
  const gmstDeg = (gmstHours % 24) * 15;

  return {
    lat: declination / DEG,
    lon: wrapLongitude(rightAscension / DEG - gmstDeg),
  };
}

function wrapLongitude(deg) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Apparent solar time at a longitude — near enough to "what the clock on the
 * wall says" to describe an event as having happened at night or midday.
 * @returns {string} A 24-hour "HH:MM".
 */
export function localSolarTime(lon, when = Date.now()) {
  const ms = when instanceof Date ? when.getTime() : when;
  const sun = subsolarPoint(ms);
  // Noon sits at the subsolar meridian; every 15° east of it adds an hour.
  const hours = (12 + wrapLongitude(lon - sun.lon) / 15 + 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Rough daylight label for a point at an instant. */
export function daylightPhase(lat, lon, when = Date.now()) {
  const sun = subsolarPoint(when);
  const a = lat * DEG;
  const b = sun.lat * DEG;
  const dLon = wrapLongitude(lon - sun.lon) * DEG;
  // Solar elevation angle from the spherical law of cosines.
  const elevation = Math.asin(
    Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(dLon)
  ) / DEG;

  if (elevation > 6) return "in daylight";
  if (elevation > -0.833) return "around sunrise or sunset";
  if (elevation > -18) return "in twilight";
  return "in darkness";
}
