export const EARTH_RADIUS_KM = 6371;

export function normalizeLongitude(lon) {
  return ((lon + 540) % 360) - 180;
}

export function distanceKm(aLat, aLon, bLat, bLon) {
  const toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad;
  const dLon = normalizeLongitude(bLon - aLon) * toRad;
  const lat1 = aLat * toRad;
  const lat2 = bLat * toRad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Ray-cast after unwrapping each edge continuously across the date line. */
export function pointInRing(lat, lon, ring) {
  if (!ring?.length) return false;
  const unwrapped = new Array(ring.length);
  unwrapped[0] = [ring[0][0], ring[0][1]];
  for (let i = 1; i < ring.length; i++) {
    const previousLon = unwrapped[i - 1][0];
    unwrapped[i] = [
      previousLon + normalizeLongitude(ring[i][0] - previousLon),
      ring[i][1],
    ];
  }
  const queryLon = unwrapped[0][0] + normalizeLongitude(lon - unwrapped[0][0]);
  let inside = false;
  for (let i = 0, j = unwrapped.length - 1; i < unwrapped.length; j = i++) {
    const [xi, yi] = unwrapped[i];
    const [xj, yj] = unwrapped[j];
    const crosses = (yi > lat) !== (yj > lat) &&
      queryLon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function pointInPolygon(lat, lon, polygon) {
  if (!polygon?.length || !pointInRing(lat, lon, polygon[0])) return false;
  for (let i = 1; i < polygon.length; i++) {
    if (pointInRing(lat, lon, polygon[i])) return false;
  }
  return true;
}

export function pointInCountry(lat, lon, polygons) {
  return Boolean(polygons?.some((polygon) => pointInPolygon(lat, lon, polygon)));
}

/**
 * Fast conservative distance to a Natural Earth boundary. Vertex distance is
 * sufficient for the coarse 110m dataset and the intentionally broad 300 km
 * offshore band.
 */
export function distanceToCountryKm(lat, lon, polygons) {
  if (!polygons?.length) return Infinity;
  if (pointInCountry(lat, lon, polygons)) return 0;
  let nearest = Infinity;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const [borderLon, borderLat] of ring) {
        nearest = Math.min(nearest, distanceKm(lat, lon, borderLat, borderLon));
      }
    }
  }
  return nearest;
}

export function countrySeismicStats(quakes, country, borderData, {
  nearbyKm = 300,
  centroidFallbackKm = 250,
} = {}) {
  const polygons = borderData?.[country.code] || null;
  const inside = [];
  const nearby = [];

  for (const quake of quakes) {
    if (polygons && pointInCountry(quake.lat, quake.lon, polygons)) {
      inside.push(quake);
      continue;
    }
    const distance = polygons
      ? distanceToCountryKm(quake.lat, quake.lon, polygons)
      : distanceKm(quake.lat, quake.lon, country.lat, country.lon);
    if (distance <= (polygons ? nearbyKm : centroidFallbackKm)) nearby.push(quake);
  }

  const primary = polygons ? inside : nearby;
  return {
    inside,
    nearby,
    strongest: primary.reduce((best, quake) => !best || quake.mag > best.mag ? quake : best, null),
    latest: primary.reduce((best, quake) => !best || quake.time > best.time ? quake : best, null),
    usesBorders: Boolean(polygons),
    nearbyKm: polygons ? nearbyKm : centroidFallbackKm,
  };
}
