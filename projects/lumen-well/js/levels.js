export const BOARD = { halfWidth: 5.5, halfDepth: 7.4 };
export const EDGE_GAP = 0.5;

const art = (style, architecture, floorA, floorB, fog, key, fill, rim, solved) => ({
  style, architecture, floorA, floorB, fog, key, fill, rim, solved,
});

// Mechanics are optional arrays. Slopes are smooth raised fields whose height and
// gradient are sampled by both rendering and physics; currents are floor-bound
// forces; goals may be true, false, or available only during an open pulse.
export const LEVELS = [
  {
    numeral: "I", name: "The First Light", hint: "Draw toward the basin.", accent: 0xd8ab62,
    visual: art(0, "halo", 0x11100d, 0x302617, 0x070706, 0xffd99b, 0x9bd9d1, 0x7b63d1, [1.8, 7.1, 7.2]),
    start: { x: 0, z: 4.8 }, goal: { x: 0, z: -4.8 }, walls: [], bumpers: [],
  },
  {
    numeral: "II", name: "The Quiet Divide", hint: "Momentum carries through the opening.", accent: 0xbce9e2,
    visual: art(1, "monolith", 0x091110, 0x17302d, 0x030a0a, 0xc9fff6, 0x69b6ad, 0x527fbe, [-1.8, 7.4, 7.5]),
    start: { x: -3.8, z: 5.1 }, goal: { x: 3.7, z: -5 },
    walls: [
      { x: -1.8, z: 1.35, w: 6.4, d: 0.34, h: 0.72 },
      { x: 4.45, z: 1.35, w: 1.1, d: 0.34, h: 0.72 },
      { x: -4.075, z: -2.05, w: 1.85, d: 0.34, h: 0.72 },
      { x: 1.475, z: -2.05, w: 7.05, d: 0.34, h: 0.72 },
    ],
    bumpers: [{ x: 2.9, z: 4, r: 0.62 }],
  },
  {
    numeral: "III", name: "The Incline", hint: "Read the ridge. Gravity changes across its face.", accent: 0xe5c384,
    visual: art(2, "halo", 0x100d08, 0x342817, 0x070604, 0xffe2a6, 0xd1a96d, 0x82c9c3, [1.5, 7.3, 7.7]),
    start: { x: -3.9, z: 5.2 }, goal: { x: 3.9, z: -5.1 }, walls: [], bumpers: [],
    slopes: [
      { x: 0, z: 2.35, w: 10.8, d: 3.5, rise: 0.95 },
      { x: 0, z: -2.25, w: 10.8, d: 3.7, rise: 1.18 },
    ],
  },
  {
    numeral: "IV", name: "The Drift", hint: "The luminous grain reveals the current.", accent: 0x7fe3dc,
    visual: art(2, "veil", 0x061110, 0x153632, 0x020908, 0xcafff7, 0x62c8bd, 0x617fd0, [-1.7, 7.1, 7.4]),
    start: { x: 0, z: 5.7 }, goal: { x: 0, z: -5.7 }, walls: [], bumpers: [],
    fields: [
      { x: -2.3, z: 2.1, w: 5.4, d: 3.1, dx: 1, dz: -0.3, strength: 9.2, boost: 1.18, dominant: true },
      { x: 2.3, z: -2.1, w: 5.4, d: 3.1, dx: -1, dz: -0.35, strength: 9.6, boost: 1.18, dominant: true },
    ],
  },
  {
    numeral: "V", name: "The Patient Gate", hint: "Slow down before the veil. A closed gate takes a life.", accent: 0x8ee6b4,
    visual: art(5, "gatehouse", 0x07120d, 0x17352a, 0x030907, 0xd4fff0, 0x5fc4a1, 0x4f8fd6, [1.6, 6.9, 7]),
    start: { x: 0, z: 5.9 }, goal: { x: 0, z: -5.9 }, walls: [], bumpers: [],
    gates: [
      { x: 0, z: 1.6, w: 11, d: 0.3, h: 0.82, threshold: 2.8, lethal: true },
      { x: 0, z: -3.1, w: 11, d: 0.3, h: 0.82, threshold: 2.35, lethal: true },
    ],
  },
  {
    numeral: "VI", name: "The Fading Floor", hint: "Cross once. Lit plates remember your weight.", accent: 0xf0a990,
    visual: art(3, "veil", 0x130a08, 0x382019, 0x080403, 0xffd1bd, 0xcf806a, 0x7a82d4, [-1.4, 7.2, 7.6]),
    start: { x: -4.2, z: 5.5 }, goal: { x: 4.2, z: -5.5 }, walls: [], bumpers: [],
    tiles: [
      { x: -2.7, z: 2.6, w: 2.2, d: 2.1, delay: 0.72 },
      { x: 0, z: 0.4, w: 2.2, d: 2.1, delay: 0.62 },
      { x: 2.7, z: -2.1, w: 2.2, d: 2.1, delay: 0.54 },
    ],
  },
  {
    numeral: "VII", name: "The Split Path", hint: "Angled glass carries light sideways.", accent: 0xf2a6c8,
    visual: art(6, "prismatic", 0x120912, 0x371a33, 0x080409, 0xffd7ea, 0xb06fa8, 0x6f7fd8, [-2, 7, 7.3]),
    start: { x: -4.3, z: 5.6 }, goal: { x: 4.3, z: -5.6 },
    walls: [
      { x: -2.35, z: 1.2, w: 5.3, d: 0.3, h: 0.7, bounce: 1.08 },
      { x: 4.35, z: 1.2, w: 1.3, d: 0.3, h: 0.7, bounce: 1.08 },
      { x: -3.15, z: -1.9, w: 3.7, d: 0.3, h: 0.7, bounce: 1.08 },
      { x: 2.65, z: -1.9, w: 4.7, d: 0.3, h: 0.7, bounce: 1.08 },
    ],
    prisms: [
      { x: 3.4, z: 3.7, angle: Math.PI * 0.25, length: 2.4 },
      { x: -2.2, z: -0.4, angle: -Math.PI * 0.25, length: 2.2 },
      { x: 3.1, z: -4.1, angle: Math.PI * 0.25, length: 2 },
    ],
    bumpers: [{ x: -0.6, z: 4.3, r: 0.6 }],
  },
  {
    numeral: "VIII", name: "Twin Glass", hint: "Strike either glass gate. Both rotate to open the path.", accent: 0xaeb8ff,
    visual: art(6, "prismatic", 0x090b15, 0x22294e, 0x04050b, 0xe7e9ff, 0x8394e8, 0x78d2ca, [1.8, 7.1, 7.5]),
    start: { x: -4.1, z: 5.5 }, goal: { x: 4.15, z: -5.45 },
    walls: [
      { x: -4.15, z: 1.65, w: 2.7, d: 0.34, h: 0.76, bounce: 0.78 },
      { x: 4.15, z: 1.65, w: 2.7, d: 0.34, h: 0.76, bounce: 0.78 },
      { x: -4.15, z: -2.05, w: 2.7, d: 0.34, h: 0.76, bounce: 0.78 },
      { x: 4.15, z: -2.05, w: 2.7, d: 0.34, h: 0.76, bounce: 0.78 },
    ],
    bumpers: [],
    prisms: [
      { x: 0, z: 1.65, angle: 0, length: 5.5, linkId: "twin", step: Math.PI / 2, thickness: 0.16 },
      { x: 0, z: -2.05, angle: 0, length: 5.5, linkId: "twin", step: -Math.PI / 2, thickness: 0.16 },
    ],
  },
  {
    numeral: "IX", name: "The Moving Veil", hint: "Climb the ridge, read the arrows, then cross each moving opening.", accent: 0xc8c2ff,
    visual: art(3, "veil", 0x0b0914, 0x241c42, 0x05040a, 0xe2d7ff, 0x8776d9, 0x65c5c1, [-2.2, 7.2, 7.7]),
    start: { x: -3.9, z: 5.2 }, goal: { x: 3.9, z: -5.15 },
    walls: [
      { x: 0, z: 1.05, w: 8.6, d: 0.34, h: 0.82, motion: { axis: "x", range: 1.25, speed: 0.86, phase: 0 } },
      { x: 0, z: -2.35, w: 8.6, d: 0.34, h: 0.82, motion: { axis: "x", range: 1.25, speed: 0.86, phase: Math.PI } },
    ],
    slopes: [{ x: 0, z: 3.25, w: 10.8, d: 3.4, rise: 1.02 }],
    fields: [{ x: 0, z: -0.7, w: 9.4, d: 2.1, dx: 0.85, dz: -0.28, strength: 3.35, boost: 1.18 }],
    bumpers: [
      { x: -2.6, z: -3.7, r: 0.54 },
      { x: 1.5, z: -4.25, r: 0.54 },
    ],
  },
  {
    numeral: "X", name: "The Cut Beam", hint: "Move in the dark interval. The filament warns before it burns.", accent: 0xff8d78,
    visual: art(5, "gatehouse", 0x150806, 0x3b1712, 0x090302, 0xffc0ae, 0xdb725d, 0x7d83d5, [1.8, 6.8, 7.2]),
    start: { x: 0, z: 5.8 }, goal: { x: 0, z: -5.8 }, walls: [], bumpers: [],
    lasers: [
      { x1: -5.2, z1: 2.6, x2: 5.2, z2: 2.6, period: 2.6, active: 0.82, warning: 0.5, phase: 0.1 },
      { x1: -5.2, z1: -0.5, x2: 5.2, z2: -0.5, period: 3.1, active: 0.92, warning: 0.55, phase: 1.45 },
      { x1: -5.2, z1: -3.6, x2: 5.2, z2: -3.6, period: 2.8, active: 0.76, warning: 0.5, phase: 0.85 },
    ],
  },
  {
    numeral: "XI", name: "The Lumen Sequence", hint: "Wake the one, two, then three-light seals to open the final well.", accent: 0x79d8ed,
    visual: art(1, "monolith", 0x071116, 0x183844, 0x02090c, 0xd2f8ff, 0x70bfd0, 0x8978d8, [-1.8, 7, 7.4]),
    start: { x: 0, z: 5.7 },
    goals: [{ x: 0, z: -5.7, type: "locked" }],
    switches: [
      { x: -3.25, z: 3.55, order: 0 },
      { x: 3.35, z: 0.15, order: 1 },
      { x: -3.25, z: -3.05, order: 2 },
    ],
    walls: [
      { x: -1.95, z: 1.7, w: 7.1, d: 0.34, h: 0.78, bounce: 0.74 },
      { x: 1.95, z: -1.55, w: 7.1, d: 0.34, h: 0.78, bounce: 0.74 },
    ],
    bumpers: [],
  },
];
