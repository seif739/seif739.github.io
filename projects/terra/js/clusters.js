const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;
const MAX_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const CELL = 0.05;

function unitVector(quake) {
  const lat = quake.lat * DEG;
  const lon = quake.lon * DEG;
  const cos = Math.cos(lat);
  return { x: cos * Math.cos(lon), y: Math.sin(lat), z: -cos * Math.sin(lon) };
}

function distanceKm(a, b) {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  return Math.acos(dot) * EARTH_RADIUS_KM;
}

// Magnitude-scaled Gardner–Knopoff-style windows. These are deliberately
// conservative and produce probable sequences, not authoritative aftershocks.
function spatialWindowKm(magnitude) {
  return Math.min(280, Math.max(18, 18 * Math.pow(10, 0.32 * (magnitude - 3))));
}

function temporalWindowMs(magnitude) {
  const hours = Math.min(336, Math.max(24, 24 * Math.pow(2, magnitude - 3)));
  return hours * 60 * 60 * 1000;
}

function key(v) {
  return `${Math.floor((v.x + 1) / CELL)},${Math.floor((v.y + 1) / CELL)},${Math.floor((v.z + 1) / CELL)}`;
}

function neighboringKeys(v) {
  const x = Math.floor((v.x + 1) / CELL);
  const y = Math.floor((v.y + 1) / CELL);
  const z = Math.floor((v.z + 1) / CELL);
  const result = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) result.push(`${x + dx},${y + dy},${z + dz}`);
    }
  }
  return result;
}

/**
 * Groups events linked by magnitude-scaled space/time windows.
 * Transitive links intentionally keep a migrating swarm in one sequence.
 */
export function clusterQuakes(quakes, minimumMembers = 3) {
  if (quakes.length < minimumMembers) return [];
  const events = [...quakes].sort((a, b) => a.time - b.time);
  const vectors = events.map(unitVector);
  const parent = events.map((_, index) => index);
  const rank = new Uint8Array(events.length);
  const buckets = new Map();

  const root = (value) => {
    let current = value;
    while (parent[current] !== current) {
      parent[current] = parent[parent[current]];
      current = parent[current];
    }
    return current;
  };
  const union = (a, b) => {
    let ra = root(a);
    let rb = root(b);
    if (ra === rb) return;
    if (rank[ra] < rank[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra;
    if (rank[ra] === rank[rb]) rank[ra]++;
  };

  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const vector = vectors[i];
    for (const neighborKey of neighboringKeys(vector)) {
      const candidates = buckets.get(neighborKey);
      if (!candidates) continue;
      for (let c = candidates.length - 1; c >= 0; c--) {
        const j = candidates[c];
        const age = event.time - events[j].time;
        if (age > MAX_WINDOW_MS) break;
        const mainMagnitude = Math.max(event.mag, events[j].mag);
        if (age > temporalWindowMs(mainMagnitude)) continue;
        if (distanceKm(vector, vectors[j]) <= spatialWindowKm(mainMagnitude)) union(i, j);
      }
    }
    const ownKey = key(vector);
    if (!buckets.has(ownKey)) buckets.set(ownKey, []);
    buckets.get(ownKey).push(i);
  }

  const groups = new Map();
  for (let i = 0; i < events.length; i++) {
    const id = root(i);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(i);
  }

  const sequences = [];
  for (const indices of groups.values()) {
    if (indices.length < minimumMembers) continue;
    const members = indices.map((index) => events[index]).sort((a, b) => a.time - b.time);
    const mainshock = members.reduce((strongest, event) => event.mag > strongest.mag ? event : strongest);
    const sum = indices.reduce((acc, index) => {
      acc.x += vectors[index].x;
      acc.y += vectors[index].y;
      acc.z += vectors[index].z;
      return acc;
    }, { x: 0, y: 0, z: 0 });
    const length = Math.hypot(sum.x, sum.y, sum.z) || 1;
    const center = { x: sum.x / length, y: sum.y / length, z: sum.z / length };
    const lat = Math.asin(center.y) / DEG;
    const lon = Math.atan2(-center.z, center.x) / DEG;
    const radiusKm = Math.max(12, ...indices.map((index) => distanceKm(center, vectors[index])));
    sequences.push({
      id: `seq-${mainshock.id}`,
      lat,
      lon,
      count: members.length,
      members,
      mainshock,
      radiusKm,
      startTime: members[0].time,
      endTime: members[members.length - 1].time,
      activationTime: members[Math.min(minimumMembers - 1, members.length - 1)].time,
    });
  }

  return sequences.sort((a, b) => b.count - a.count || b.mainshock.mag - a.mainshock.mag);
}
