import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { feltRadiusKm, intensitySource, resolveIntensity } from "./intensity.js";

export const GLOBE_RADIUS = 1;

const DEG = Math.PI / 180;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export function latLonToVec3(lat, lon, radius = GLOBE_RADIUS, target = null) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return target ? target.set(x, y, z) : new THREE.Vector3(x, y, z);
}

// Magnitude is logarithmic, so the ramp is deliberately front-loaded:
// most events are under 3 and should stay visually quiet.
export const MAG_STOPS = [
  { mag: 0, color: 0x2f6f8f, label: "< 2" },
  { mag: 2, color: 0x35c8c0, label: "2 - 3" },
  { mag: 3, color: 0x8ede5a, label: "3 - 4" },
  { mag: 4, color: 0xf5c542, label: "4 - 5" },
  { mag: 5, color: 0xf5803e, label: "5 - 6" },
  { mag: 6, color: 0xff3b3b, label: "6+" },
];

// PB2002 two-letter plate codes. Anything missing falls back to the raw code.
const PLATE_NAMES = {
  AF: "Africa", AM: "Amur", AN: "Antarctica", AP: "Altiplano", AR: "Arabia",
  AS: "Aegean Sea", AT: "Anatolia", AU: "Australia", BH: "Bird's Head",
  BR: "Balmoral Reef", BS: "Banda Sea", BU: "Burma", CA: "Caribbean",
  CL: "Caroline", CO: "Cocos", CR: "Conway Reef", EA: "Easter", EU: "Eurasia",
  FT: "Futuna", GP: "Galapagos", IN: "India", JF: "Juan de Fuca",
  JZ: "Juan Fernandez", KE: "Kermadec", MA: "Mariana", MN: "Manus",
  MO: "Maoke", MS: "Molucca Sea", NA: "North America", NB: "North Bismarck",
  ND: "North Andes", NH: "New Hebrides", NI: "Niuafo'ou", NZ: "Nazca",
  OK: "Okhotsk", ON: "Okinawa", PA: "Pacific", PM: "Panama",
  PS: "Philippine Sea", RI: "Rivera", SA: "South America", SB: "South Bismarck",
  SC: "Scotia", SL: "Shetland", SO: "Somalia", SS: "Solomon Sea", SU: "Sunda",
  SW: "Sandwich", TI: "Timor", TO: "Tonga", WL: "Woodlark", YA: "Yangtze",
};

const EARTH_RADIUS_KM = 6371;

/** Decodes an image and hands back its raw pixels for CPU-side sampling. */
async function readImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return { data: ctx.getImageData(0, 0, w, h).data, w, h };
}

export const DEPTH_STOPS = [
  { depth: 0, color: 0x5ff5e6, label: "0 - 30 km" },
  { depth: 30, color: 0x4da6ff, label: "30 - 100" },
  { depth: 100, color: 0x8f78ff, label: "100 - 300" },
  { depth: 300, color: 0xee65dc, label: "300 - 500" },
  { depth: 500, color: 0xff715b, label: "500+ km" },
];

/** World-space marker diameter. Compresses the tail so an M8 stays readable. */
export function markerWorldSize(mag) {
  const m = THREE.MathUtils.clamp(Number.isFinite(mag) ? mag : 0, 0, 9);
  return 0.008 + Math.pow(m / 9, 1.5) * 0.085;
}

export function magColor(mag) {
  const m = Number.isFinite(mag) ? mag : 0;
  let stop = MAG_STOPS[0];
  for (const s of MAG_STOPS) if (m >= s.mag) stop = s;
  return new THREE.Color(stop.color);
}

export function depthColor(depth) {
  const d = Number.isFinite(depth) ? depth : 0;
  let stop = DEPTH_STOPS[0];
  for (const s of DEPTH_STOPS) if (d >= s.depth) stop = s;
  return new THREE.Color(stop.color);
}

// aSize is a world-space diameter. uPixelScale converts it to pixels for the
// current projection, so markers keep a stable on-screen size across viewports.
const MARKER_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute vec3 aDepthColor;
attribute float aTime;
varying vec3 vColor;
uniform float uPixelScale;
uniform float uColorMode;
uniform float uTimeline;
void main() {
  vColor = mix(aColor, aDepthColor, uColorMode);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float visible = step(aTime, uTimeline);
  gl_PointSize = clamp(aSize * uPixelScale / -mv.z, 2.0, 120.0) * visible;
  gl_Position = projectionMatrix * mv;
}
`;

const MARKER_FRAG = /* glsl */ `
varying vec3 vColor;
uniform float uReveal;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float core = smoothstep(0.5, 0.0, r);
  float halo = pow(1.0 - r, 3.0) * 0.4;
  float a = clamp(core * 0.95 + halo, 0.0, 1.0);
  gl_FragColor = vec4(vColor * (0.55 + core * 1.35), a * uReveal);
}
`;

// The land layer doubles as the intro effect: every dot interpolates from a
// scattered dust position to its true place on the sphere.
const LAND_VERT = /* glsl */ `
attribute vec3 aScatter;
attribute float aDelay;
attribute float aCity;
uniform float uAssemble;
uniform float uNight;
uniform float uOpacity;
uniform float uPixelScale;
uniform float uSize;
uniform float uTime;
uniform vec3 uSunDir;
varying float vCity;
varying float vFormed;
varying float vOpacity;
varying float vSun;
void main() {
  float local = clamp((uAssemble - aDelay * 0.45) / 0.55, 0.0, 1.0);
  float formed = 1.0 - pow(1.0 - local, 3.0);

  vec3 drift = aScatter;
  float ang = uTime * 0.09 + aDelay * 6.2831;
  float ca = cos(ang);
  float sa = sin(ang);
  drift.xz = vec2(ca * drift.x - sa * drift.z, sa * drift.x + ca * drift.z);

  vec3 p = mix(drift, position, formed);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);

  // Light from the dot's true home, not its drifting position, so the
  // terminator stays put while the planet assembles.
  vSun = dot(normalize(position), uSunDir);
  vCity = aCity;
  float glow = aCity * (1.0 - smoothstep(-0.12, 0.16, vSun)) * uNight;

  gl_PointSize = clamp(uSize * uPixelScale / -mv.z * (1.0 + (1.0 - formed) * 1.9) * (1.0 + glow * 0.85), 1.0, 40.0);
  vFormed = formed;
  vOpacity = uOpacity;
  gl_Position = projectionMatrix * mv;
}
`;

const LAND_FRAG = /* glsl */ `
uniform float uNight;
varying float vCity;
varying float vFormed;
varying float vOpacity;
varying float vSun;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float soft = smoothstep(1.0, 0.15, r);

  vec3 dust = vec3(0.62, 0.95, 1.0);
  vec3 land = vec3(0.455, 0.663, 0.839);

  float day = smoothstep(-0.12, 0.16, vSun);
  // A narrow warm band rides the terminator, the way a sunrise line does.
  float dusk = exp(-pow(vSun / 0.16, 2.0));
  vec3 lit = mix(vec3(0.106, 0.153, 0.278), land * 1.32, day);
  lit += vec3(1.0, 0.52, 0.26) * dusk * 0.34;
  // Real city lights, sampled from the DMSP night-lights mosaic.
  lit += vec3(1.0, 0.76, 0.42) * vCity * (1.0 - day) * 1.7;

  vec3 surface = mix(land, lit, uNight);
  float alpha = soft * vOpacity * (1.0 + vCity * (1.0 - day) * uNight * 0.6);
  gl_FragColor = vec4(mix(dust, surface, vFormed) * mix(1.7, 1.0, vFormed), min(1.0, alpha));
}
`;

const SHELL_VERT = /* glsl */ `
varying vec3 vObjNormal;
void main() {
  vObjNormal = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// The shell is an occluder first and a surface second, so day-side lift stays
// slight: enough to carry the terminator across open ocean, not enough to
// compete with the markers.
const SHELL_FRAG = /* glsl */ `
uniform float uNight;
uniform float uOpacity;
uniform vec3 uSunDir;
varying vec3 vObjNormal;
void main() {
  float sun = dot(vObjNormal, uSunDir);
  float day = smoothstep(-0.14, 0.2, sun);
  float dusk = exp(-pow(sun / 0.11, 2.0));
  vec3 night = vec3(0.016, 0.031, 0.063);
  vec3 lit = mix(night, vec3(0.043, 0.098, 0.169), day) + vec3(0.13, 0.045, 0.02) * dusk;
  gl_FragColor = vec4(mix(vec3(0.031, 0.059, 0.11), lit, uNight), uOpacity);
}
`;

const PULSE_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
attribute float aTime;
varying vec3 vColor;
varying float vPhase;
uniform float uTime;
uniform float uPixelScale;
uniform float uTimeline;
void main() {
  vColor = aColor;
  vPhase = fract(uTime * 0.4 + aPhase);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float visible = step(aTime, uTimeline);
  gl_PointSize = clamp(aSize * uPixelScale / -mv.z, 4.0, 300.0) * visible;
  gl_Position = projectionMatrix * mv;
}
`;

const PULSE_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vPhase;
uniform float uReveal;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float ring = 1.0 - smoothstep(0.0, 0.13, abs(r - vPhase));
  float fade = 1.0 - vPhase;
  gl_FragColor = vec4(vColor, ring * fade * 0.5 * uReveal);
}
`;

const SEQUENCE_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aTime;
attribute vec3 aColor;
varying float vPhase;
varying vec3 vColor;
uniform float uPixelScale;
uniform float uTime;
uniform float uTimeline;
uniform float uVisible;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float shown = step(aTime, uTimeline) * uVisible;
  vPhase = fract(uTime * 0.11 + aPhase);
  vColor = aColor;
  gl_PointSize = clamp(aSize * uPixelScale / -mv.z, 12.0, 420.0) * shown;
  gl_Position = projectionMatrix * mv;
}
`;

const SEQUENCE_FRAG = /* glsl */ `
varying float vPhase;
varying vec3 vColor;
uniform float uReveal;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p) * 2.0;
  if (r > 1.0) discard;
  float outer = 1.0 - smoothstep(0.0, 0.045, abs(r - 0.86));
  float wave = 1.0 - smoothstep(0.0, 0.055, abs(r - vPhase * 0.82));
  float inner = 1.0 - smoothstep(0.0, 0.035, abs(r - 0.34));
  float haze = pow(1.0 - r, 3.0) * 0.12;
  float alpha = outer * 0.2 + inner * 0.28 + wave * (1.0 - vPhase) * 0.52 + haze;
  gl_FragColor = vec4(vColor * (0.85 + wave * 0.8), alpha * uReveal);
}
`;

const FELT_VERT = /* glsl */ `
attribute float aSize;
attribute float aTime;
attribute vec3 aColor;
varying vec3 vColor;
uniform float uPixelScale;
uniform float uTimeline;
uniform float uVisible;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float shown = step(aTime, uTimeline) * uVisible;
  vColor = aColor;
  gl_PointSize = clamp(aSize * uPixelScale / -mv.z, 7.0, 360.0) * shown;
  gl_Position = projectionMatrix * mv;
}
`;

const FELT_FRAG = /* glsl */ `
varying vec3 vColor;
uniform float uReveal;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p) * 2.0;
  if (r > 1.0) discard;
  float veil = pow(1.0 - r, 2.4);
  float edge = 1.0 - smoothstep(0.72, 1.0, r);
  gl_FragColor = vec4(vColor * (0.72 + veil * 0.32), (veil * 0.16 + edge * 0.025) * uReveal);
}
`;

const ATMO_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vObjNormal;
varying vec3 vView;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vObjNormal = normalize(normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const ATMO_FRAG = /* glsl */ `
varying vec3 vNormal;
varying vec3 vObjNormal;
varying vec3 vView;
uniform vec3 uColor;
uniform float uNight;
uniform float uOpacity;
uniform vec3 uSunDir;
void main() {
  float rim = pow(clamp(0.5 - dot(vNormal, normalize(-vView)), 0.0, 1.0), 4.0);
  float sun = dot(vObjNormal, uSunDir);
  // Air scatters toward the sun, so the lit limb is bright and the night limb
  // keeps only a faint residual glow.
  float lit = smoothstep(-0.5, 0.35, sun);
  vec3 col = mix(uColor * 0.22, uColor, lit);
  col = mix(col, vec3(1.0, 0.45, 0.24), exp(-pow(sun / 0.22, 2.0)) * 0.55);
  float gain = mix(1.0, 0.3 + lit * 1.05, uNight);
  gl_FragColor = vec4(mix(uColor, col, uNight), 1.0) * rim * 0.5 * uOpacity * gain;
}
`;

const PLATE_VERT = /* glsl */ `
attribute float aPhase;
varying float vPulse;
uniform float uTime;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vPulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(aPhase * 18.0 - uTime * 1.7), 8.0);
  gl_PointSize = 1.0 + vPulse * 2.2;
  gl_Position = projectionMatrix * mv;
}
`;

const PLATE_FRAG = /* glsl */ `
varying float vPulse;
uniform float uReveal;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.05, length(p)) * vPulse;
  gl_FragColor = vec4(0.22, 0.82, 1.0, a * 0.72 * uReveal);
}
`;

const COUNTRY_BORDER_VERT = /* glsl */ `
attribute float aProgress;
varying float vProgress;
void main() {
  vProgress = aProgress;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const COUNTRY_BORDER_BASE_FRAG = /* glsl */ `
varying float vProgress;
uniform float uReveal;
uniform float uOpacity;
void main() {
  float shown = 1.0 - step(uReveal, vProgress);
  gl_FragColor = vec4(0.18, 0.78, 1.0, shown * 0.42 * uOpacity);
}
`;

const COUNTRY_BORDER_GLOW_FRAG = /* glsl */ `
varying float vProgress;
uniform float uReveal;
uniform float uTime;
uniform float uOpacity;
void main() {
  float shown = 1.0 - step(uReveal, vProgress);
  float head = 1.0 - smoothstep(0.0, 0.055, abs(vProgress - uReveal));
  float scanAt = fract(uTime * 0.075);
  float scanDistance = min(abs(vProgress - scanAt), 1.0 - abs(vProgress - scanAt));
  float scan = (1.0 - smoothstep(0.0, 0.035, scanDistance)) * step(0.999, uReveal);
  float alpha = max(head, scan * 0.85) * shown * uOpacity;
  gl_FragColor = vec4(0.42, 0.94, 1.0, alpha);
}
`;

export class Globe {
  constructor(canvas) {
    this.canvas = canvas;
    this.markers = null;
    this.pulses = null;
    this.plateGroup = null;
    this.plateParticles = null;
    this.plateLookup = null;
    this.platesVisible = true;
    // One shared vector: every lighting shader aliases it, so writing to it in
    // place updates them all without touching a uniform per frame.
    this.sunDir = new THREE.Vector3(1, 0, 0);
    this.night = 0;
    this.nightTarget = 0;
    this.focusRing = null;
    this.cameraTween = null;
    this.soloFocus = null;
    this.soloBeacon = null;
    this.storyShot = null;
    this.storyJourney = null;
    this.storyRoute = null;
    this.comparisonGroup = null;
    this.countryFlight = null;
    this.countryBorderData = null;
    this.countryOutline = null;
    this.sequences = [];
    this.sequenceHalos = null;
    this.sequencesVisible = true;
    this.feltLayer = null;
    this.feltVisible = false;
    this.timeline = 1;
    this.colorMode = 0;
    this.colorModeTarget = 0;
    this.quakes = [];
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    // The intro drives the camera directly, so orbit damping has to stand down.
    this.introActive = false;
    this.dataReveal = 1;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
    this.camera.position.set(0, 0.55, 3.1);
    this.fitted = false;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.7;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.32;
    // Grabbing the globe outranks any framing we are holding for the narration.
    this.controls.addEventListener("start", () => {
      this.storyShot = null;
    });

    this.raycaster = new THREE.Raycaster();
    this.raycaster.params.Points.threshold = 0.022;

    this.#buildStatics();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  #buildStatics() {
    // A near-black sphere occludes dots on the far side so the globe reads as solid.
    this.shell = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 0.985, 64, 64),
      new THREE.ShaderMaterial({
        vertexShader: SHELL_VERT,
        fragmentShader: SHELL_FRAG,
        uniforms: {
          uNight: { value: 0 },
          uOpacity: { value: 1 },
          uSunDir: { value: this.sunDir },
        },
        transparent: true,
      })
    );
    // A transparent shell sorts into the same bucket as the dot layers and they
    // all sit at the origin, so draw order has to be stated explicitly.
    this.shell.renderOrder = -1;
    this.scene.add(this.shell);

    this.atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 1.1, 64, 64),
      new THREE.ShaderMaterial({
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color(0x4c9ee0) },
          uNight: { value: 0 },
          uOpacity: { value: 1 },
          uSunDir: { value: this.sunDir },
        },
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    this.scene.add(this.atmosphere);

    const stars = this.#makeStarfield();
    stars.renderOrder = -2;
    this.scene.add(stars);
  }

  /**
   * Points the lighting at the sun. Every shader shares one vector object, so
   * this writes in place rather than reassigning a uniform per material.
   */
  setSunDirection(lat, lon) {
    latLonToVec3(lat, lon, 1, this.sunDir);
  }

  /** Target strength of the day/night pass; render() eases toward it. */
  setNightMode(enabled) {
    this.nightTarget = enabled ? 1 : 0;
  }

  /** Fades the solid planet in as the dust settles during the intro. */
  setSurface(amount) {
    const v = THREE.MathUtils.clamp(amount, 0, 1);
    this.shell.visible = v > 0.05;
    this.shell.material.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(v, 0.05, 0.6);
    // Depth writes have to wait, or the invisible shell would occlude the dust.
    this.shell.material.depthWrite = v > 0.35;
    this.atmosphere.material.uniforms.uOpacity.value = v;
  }

  /** Alpha multiplier for every live data layer, used for the intro handoff. */
  setDataReveal(amount) {
    this.dataReveal = THREE.MathUtils.clamp(amount, 0, 1);
    for (const obj of [this.markers, this.pulses, this.plateParticles, this.sequenceHalos, this.feltLayer]) {
      if (obj) obj.material.uniforms.uReveal.value = this.dataReveal;
    }
    if (this.plateGroup) this.plateGroup.children[0].material.opacity = 0.2 * this.dataReveal;
    if (this.countryOutline) {
      for (const child of this.countryOutline.children) {
        child.material.uniforms.uOpacity.value = this.dataReveal;
      }
    }
  }

  setAssemble(amount) {
    if (this.landDots) {
      this.landDots.material.uniforms.uAssemble.value = THREE.MathUtils.clamp(amount, 0, 1);
    }
  }

  fitDistance(fovDeg) {
    return this.#fitDistance(fovDeg);
  }

  async loadPlateBoundaries(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Plate boundaries returned ${response.status}`);
    const data = await response.json();
    const segments = [];
    const particlePositions = [];
    const phases = [];
    // Segment midpoints double as a nearest-boundary lookup for the narration.
    const midpoints = [];
    const midpointNames = [];
    const boundaryNames = [];
    let cursor = 0;

    for (const feature of data.features || []) {
      const geometry = feature.geometry || {};
      const props = feature.properties || {};
      const lines = geometry.type === "MultiLineString"
        ? geometry.coordinates
        : geometry.type === "LineString" ? [geometry.coordinates] : [];

      const label = props.PlateA && props.PlateB
        ? `${PLATE_NAMES[props.PlateA] || props.PlateA} – ${PLATE_NAMES[props.PlateB] || props.PlateB}`
        : props.Name || "unnamed";
      let nameIndex = boundaryNames.indexOf(label);
      if (nameIndex === -1) nameIndex = boundaryNames.push(label) - 1;

      for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
          const [lonA, latA] = line[i - 1];
          const [lonB, latB] = line[i];
          if (Math.abs(lonB - lonA) > 45) continue;
          const a = latLonToVec3(latA, lonA, GLOBE_RADIUS * 1.008);
          const b = latLonToVec3(latB, lonB, GLOBE_RADIUS * 1.008);
          segments.push(a.x, a.y, a.z, b.x, b.y, b.z);

          const mid = a.clone().add(b).normalize();
          midpoints.push(mid.x, mid.y, mid.z);
          midpointNames.push(nameIndex);

          if (cursor++ % 3 === 0) {
            particlePositions.push(a.x, a.y, a.z);
            phases.push((cursor * 0.618033) % 1);
          }
        }
      }
    }

    this.plateLookup = {
      points: new Float32Array(midpoints),
      nameIndex: new Uint16Array(midpointNames),
      names: boundaryNames,
    };

    const group = new THREE.Group();
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(segments), 3));
    const lines = new THREE.LineSegments(
      lineGeometry,
      new THREE.LineBasicMaterial({
        color: 0x36b9de,
        transparent: true,
        opacity: 0.2 * this.dataReveal,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    group.add(lines);

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(particlePositions), 3));
    particleGeometry.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(phases), 1));
    this.plateParticles = new THREE.Points(
      particleGeometry,
      new THREE.ShaderMaterial({
        vertexShader: PLATE_VERT,
        fragmentShader: PLATE_FRAG,
        uniforms: { uTime: { value: 0 }, uReveal: { value: this.dataReveal } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    group.add(this.plateParticles);
    group.visible = this.platesVisible;
    this.plateGroup = group;
    this.scene.add(group);
  }

  async loadCountryBorders(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Country borders returned ${response.status}`);
    this.countryBorderData = await response.json();
    return this.countryBorderData;
  }

  setPlatesVisible(visible) {
    this.platesVisible = Boolean(visible);
    if (this.plateGroup) this.plateGroup.visible = visible;
  }

  setColorMode(mode) {
    this.colorModeTarget = mode === "depth" ? 1 : 0;
  }

  #makeStarfield() {
    const count = 2600;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1
      );
      if (v.lengthSq() < 0.0001) v.set(1, 0, 0);
      v.normalize().multiplyScalar(24 + Math.random() * 22);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0x8fa6c4, size: 0.075, sizeAttenuation: true, transparent: true, opacity: 0.55 })
    );
  }

  /**
   * Places dots on a Fibonacci sphere and keeps only the ones over land, sampled
   * from an equirectangular mask. Which polarity means "water" is detected from
   * the image itself rather than assumed.
   */
  async buildLandDots(maskUrl, nightUrl = null, candidates = 46000) {
    const { data, w, h } = await readImage(maskUrl);
    // City lights are optional decoration; the globe is complete without them.
    const night = nightUrl ? await readImage(nightUrl).catch(() => null) : null;

    let bright = 0;
    const sampleStride = 997;
    let sampled = 0;
    for (let i = 0; i < w * h; i += sampleStride) {
      if (data[i * 4] > 127) bright++;
      sampled++;
    }
    // Oceans cover roughly 71% of the surface, so the majority tone is water.
    const waterIsBright = bright / sampled > 0.5;

    const points = [];
    const cities = [];
    for (let i = 0; i < candidates; i++) {
      const y = 1 - (i / (candidates - 1)) * 2;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = GOLDEN * i;
      const x = Math.cos(theta) * ring;
      const z = Math.sin(theta) * ring;

      const phi = Math.acos(THREE.MathUtils.clamp(y, -1, 1));
      let ang = Math.atan2(z, -x);
      if (ang < 0) ang += Math.PI * 2;

      const u = ang / (Math.PI * 2);
      const v = phi / Math.PI;

      const px = Math.min(w - 1, Math.max(0, Math.round(u * (w - 1))));
      const py = Math.min(h - 1, Math.max(0, Math.round(v * (h - 1))));
      const lum = data[(py * w + px) * 4];
      const isLand = waterIsBright ? lum < 127 : lum >= 127;
      if (!isLand) continue;

      points.push(x * GLOBE_RADIUS, y * GLOBE_RADIUS, z * GLOBE_RADIUS);

      if (night) {
        const nx = Math.min(night.w - 1, Math.max(0, Math.round(u * (night.w - 1))));
        const ny = Math.min(night.h - 1, Math.max(0, Math.round(v * (night.h - 1))));
        // The mosaic is mostly dark, so lift the floor away and curve the rest
        // or every dot picks up a faint sensor haze and the effect turns to mush.
        const lit = Math.max(0, night.data[(ny * night.w + nx) * 4] / 255 - 0.09) / 0.91;
        cities.push(Math.pow(lit, 0.7));
      } else {
        cities.push(0);
      }
    }

    const count = points.length / 3;
    const scatter = new Float32Array(count * 3);
    const delay = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Random direction, pushed out into a loose shell around the planet.
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const radius = 1.9 + Math.random() * 2.7;
      scatter.set([Math.cos(a) * r * radius, u * radius, Math.sin(a) * r * radius], i * 3);

      // A south-to-north bias makes the collapse read as a sweep, not a blink.
      const latitude = (points[i * 3 + 1] + 1) * 0.5;
      delay[i] = THREE.MathUtils.clamp(latitude * 0.55 + Math.random() * 0.45, 0, 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
    geo.setAttribute("aScatter", new THREE.BufferAttribute(scatter, 3));
    geo.setAttribute("aDelay", new THREE.BufferAttribute(delay, 1));
    geo.setAttribute("aCity", new THREE.BufferAttribute(new Float32Array(cities), 1));

    const dots = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: LAND_VERT,
        fragmentShader: LAND_FRAG,
        uniforms: {
          uAssemble: { value: this.introActive ? 0 : 1 },
          uNight: { value: this.night },
          uOpacity: { value: 0 },
          uPixelScale: { value: this.#pixelScale() },
          uSize: { value: 0.0105 },
          uSunDir: { value: this.sunDir },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      })
    );
    this.scene.add(dots);
    this.landDots = dots;
    return count;
  }

  setQuakes(quakes) {
    this.quakes = [...quakes].sort((a, b) => a.time - b.time);

    for (const obj of [this.markers, this.pulses, this.feltLayer]) {
      if (!obj) continue;
      this.scene.remove(obj);
      obj.geometry.dispose();
      obj.material.dispose();
    }
    this.markers = null;
    this.pulses = null;
    this.feltLayer = null;
    if (!this.quakes.length) return;

    const n = this.quakes.length;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const depthCol = new Float32Array(n * 3);
    const eventTime = new Float32Array(n);
    const firstTime = this.quakes[0].time;
    const timeSpan = Math.max(1, this.quakes[n - 1].time - firstTime);

    this.quakes.forEach((q, i) => {
      const v = latLonToVec3(q.lat, q.lon, GLOBE_RADIUS * 1.006);
      pos.set([v.x, v.y, v.z], i * 3);
      size[i] = markerWorldSize(q.mag);
      const c = magColor(q.mag);
      const dc = depthColor(q.depth);
      col.set([c.r, c.g, c.b], i * 3);
      depthCol.set([dc.r, dc.g, dc.b], i * 3);
      eventTime[i] = (q.time - firstTime) / timeSpan;
      q.timelinePosition = eventTime[i];
      q.vec = v;
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aDepthColor", new THREE.BufferAttribute(depthCol, 3));
    geo.setAttribute("aTime", new THREE.BufferAttribute(eventTime, 1));

    this.markers = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: MARKER_VERT,
        fragmentShader: MARKER_FRAG,
        uniforms: {
          uPixelScale: { value: this.#pixelScale() },
          uColorMode: { value: this.colorMode },
          uTimeline: { value: this.timeline },
          uReveal: { value: this.dataReveal },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.markers);

    this.#buildFeltLayer(this.quakes);
    this.#buildPulses(this.quakes);
    this.#applyPixelScale();
  }

  #buildFeltLayer(quakes) {
    const n = quakes.length;
    const positions = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const colors = new Float32Array(n * 3);
    const times = new Float32Array(n);

    quakes.forEach((quake, index) => {
      const vec = latLonToVec3(quake.lat, quake.lon, GLOBE_RADIUS * 1.004);
      positions.set(vec.toArray(), index * 3);
      const radiusKm = feltRadiusKm(quake);
      sizes[index] = THREE.MathUtils.clamp(
        2 * Math.sin(radiusKm / EARTH_RADIUS_KM) * 1.45,
        0.025,
        0.31
      );
      const resolved = resolveIntensity(quake);
      const color = new THREE.Color(intensitySource(resolved.source).color);
      colors.set(color.toArray(), index * 3);
      times[index] = quake.timelinePosition;
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("aTime", new THREE.BufferAttribute(times, 1));
    this.feltLayer = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: FELT_VERT,
        fragmentShader: FELT_FRAG,
        uniforms: {
          uPixelScale: { value: this.#pixelScale() },
          uTimeline: { value: this.timeline },
          uVisible: { value: this.feltVisible ? 1 : 0 },
          uReveal: { value: this.dataReveal },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      })
    );
    this.feltLayer.renderOrder = -0.5;
    this.scene.add(this.feltLayer);
  }

  setFeltVisible(visible) {
    this.feltVisible = Boolean(visible);
    if (this.feltLayer) {
      this.feltLayer.material.uniforms.uVisible.value = this.feltVisible ? 1 : 0;
    }
  }

  #buildPulses(quakes) {
    const notable = quakes
      .filter((q) => q.mag >= 4.2)
      .sort((a, b) => b.time - a.time)
      .slice(0, 90);
    if (!notable.length) return;

    const n = notable.length;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const phase = new Float32Array(n);
    const eventTime = new Float32Array(n);

    notable.forEach((q, i) => {
      const v = latLonToVec3(q.lat, q.lon, GLOBE_RADIUS * 1.006);
      pos.set([v.x, v.y, v.z], i * 3);
      size[i] = markerWorldSize(q.mag) * 4.5;
      const c = magColor(q.mag);
      col.set([c.r, c.g, c.b], i * 3);
      phase[i] = Math.random();
      eventTime[i] = q.timelinePosition;
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    geo.setAttribute("aTime", new THREE.BufferAttribute(eventTime, 1));

    this.pulses = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: PULSE_VERT,
        fragmentShader: PULSE_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uPixelScale: { value: this.#pixelScale() },
          uTimeline: { value: this.timeline },
          uReveal: { value: this.dataReveal },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.pulses.visible = !this.soloFocus;
    this.scene.add(this.pulses);
  }

  setSequences(sequences) {
    if (this.sequenceHalos) {
      this.scene.remove(this.sequenceHalos);
      this.sequenceHalos.geometry.dispose();
      this.sequenceHalos.material.dispose();
      this.sequenceHalos = null;
    }
    this.sequences = sequences;
    if (!sequences.length || !this.quakes.length) return;

    const firstTime = this.quakes[0].time;
    const timeSpan = Math.max(1, this.quakes[this.quakes.length - 1].time - firstTime);
    const positions = new Float32Array(sequences.length * 3);
    const sizes = new Float32Array(sequences.length);
    const colors = new Float32Array(sequences.length * 3);
    const phases = new Float32Array(sequences.length);
    const times = new Float32Array(sequences.length);

    sequences.forEach((sequence, index) => {
      const vec = latLonToVec3(sequence.lat, sequence.lon, GLOBE_RADIUS * 1.01);
      sequence.vec = vec;
      sequence.timelinePosition = THREE.MathUtils.clamp(
        (sequence.activationTime - firstTime) / timeSpan,
        0,
        1
      );
      positions.set(vec.toArray(), index * 3);
      sizes[index] = THREE.MathUtils.clamp(
        2 * Math.sin(sequence.radiusKm / EARTH_RADIUS_KM) * 1.8,
        0.055,
        0.34
      );
      const color = magColor(sequence.mainshock.mag);
      colors.set(color.toArray(), index * 3);
      phases[index] = (index * 0.61803398875) % 1;
      times[index] = sequence.timelinePosition;
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute("aTime", new THREE.BufferAttribute(times, 1));

    this.sequenceHalos = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: SEQUENCE_VERT,
        fragmentShader: SEQUENCE_FRAG,
        uniforms: {
          uPixelScale: { value: this.#pixelScale() },
          uTime: { value: this.elapsed },
          uTimeline: { value: this.timeline },
          uVisible: { value: this.sequencesVisible ? 1 : 0 },
          uReveal: { value: this.dataReveal },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sequenceHalos.renderOrder = 3;
    this.sequenceHalos.visible = !this.soloFocus;
    this.scene.add(this.sequenceHalos);
  }

  setSequencesVisible(visible) {
    this.sequencesVisible = Boolean(visible);
    if (this.sequenceHalos) {
      this.sequenceHalos.material.uniforms.uVisible.value = this.sequencesVisible ? 1 : 0;
    }
  }

  setTimeline(progress) {
    this.timeline = THREE.MathUtils.clamp(progress, 0, 1);
    if (this.markers) this.markers.material.uniforms.uTimeline.value = this.timeline;
    if (this.pulses) this.pulses.material.uniforms.uTimeline.value = this.timeline;
    if (this.sequenceHalos) this.sequenceHalos.material.uniforms.uTimeline.value = this.timeline;
    if (this.feltLayer) this.feltLayer.material.uniforms.uTimeline.value = this.timeline;

    // Binary search avoids allocating and scanning thousands of events on every
    // animation frame when the 30-day feed is playing.
    let low = 0;
    let high = this.quakes.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (this.quakes[mid].timelinePosition <= this.timeline) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  pick(ndc) {
    if (!this.markers) return null;
    this.raycaster.setFromCamera(ndc, this.camera);

    const hits = this.raycaster.intersectObject(this.markers, false);
    if (!hits.length) return null;

    // Points ignore depth, so drop anything on the far hemisphere.
    const camDir = this.camera.position.clone().normalize();
    for (const hit of hits) {
      const q = this.quakes[hit.index];
      if (
        q &&
        q.timelinePosition <= this.timeline &&
        q.vec &&
        q.vec.clone().normalize().dot(camDir) > 0.02
      ) return q;
    }
    return null;
  }

  pickSequence(ndc) {
    if (!this.sequenceHalos || !this.sequencesVisible) return null;
    this.raycaster.setFromCamera(ndc, this.camera);
    const previousThreshold = this.raycaster.params.Points.threshold;
    this.raycaster.params.Points.threshold = 0.07;
    const hits = this.raycaster.intersectObject(this.sequenceHalos, false);
    this.raycaster.params.Points.threshold = previousThreshold;
    const camDir = this.camera.position.clone().normalize();
    for (const hit of hits) {
      const sequence = this.sequences[hit.index];
      if (
        sequence &&
        sequence.timelinePosition <= this.timeline &&
        sequence.vec.clone().normalize().dot(camDir) > 0.02
      ) return sequence;
    }
    return null;
  }

  /**
   * Nearest tectonic boundary to a point on the sphere.
   * @returns {{km: number, name: string}|null}
   */
  nearestPlateBoundary(vec) {
    const lookup = this.plateLookup;
    if (!lookup || !vec) return null;
    const target = vec.clone().normalize();
    const { points, nameIndex, names } = lookup;
    let best = -2;
    let bestIndex = 0;
    for (let i = 0; i < nameIndex.length; i++) {
      const dot = target.x * points[i * 3] + target.y * points[i * 3 + 1] + target.z * points[i * 3 + 2];
      if (dot > best) {
        best = dot;
        bestIndex = i;
      }
    }
    const angle = Math.acos(THREE.MathUtils.clamp(best, -1, 1));
    return { km: angle * EARTH_RADIUS_KM, name: names[nameIndex[bestIndex]] };
  }

  /**
   * Where to put the eye so a point on the surface lands at a given spot on
   * screen. Framing is normalised device coordinates, so `{ x: 0, y: 0.3 }`
   * parks the subject three tenths of the way from centre to the top edge.
   *
   * There is no closed form, because the camera's own up vector depends on the
   * answer, so this runs a Newton solve over the exact projection and reports
   * how close it landed. Not every framing is reachable: lifting a subject near
   * the south pole above centre would need the eye to cross the pole, where the
   * horizon flips, hence the error being returned rather than assumed away.
   */
  #framedDirection(normal, distance, fovDeg, framing) {
    const radial = normal.clone().normalize();
    const targetX = THREE.MathUtils.clamp(framing?.x ?? 0, -0.8, 0.8);
    const targetY = THREE.MathUtils.clamp(framing?.y ?? 0, -0.8, 0.8);
    if (!targetX && !targetY) return { direction: radial, error: 0 };

    const tanV = Math.tan((fovDeg * DEG) / 2);
    const tanH = tanV * this.camera.aspect;

    // Compass frame at the epicentre. The eye swings along it, away from the
    // point, which is what pushes the point across the screen.
    const east = new THREE.Vector3(0, 1, 0).cross(radial);
    if (east.lengthSq() < 1e-6) east.set(1, 0, 0);
    east.normalize();
    const north = radial.clone().cross(east).normalize();

    const direction = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const toPoint = new THREE.Vector3();

    /** Exactly where the point lands for a given swing, in NDC. */
    const project = (swingEast, swingNorth) => {
      direction
        .copy(radial)
        .addScaledVector(east, -swingEast)
        .addScaledVector(north, -swingNorth)
        .normalize();
      right.set(0, 1, 0).cross(direction);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();
      up.copy(direction).cross(right).normalize();
      toPoint.copy(radial).multiplyScalar(GLOBE_RADIUS).addScaledVector(direction, -distance);
      const depth = -toPoint.dot(direction);
      if (depth <= 1e-4) return null;
      return [toPoint.dot(right) / (depth * tanH), toPoint.dot(up) / (depth * tanV)];
    };

    const probe = 0.02;
    let swingEast = 0;
    let swingNorth = 0;
    let bestEast = 0;
    let bestNorth = 0;
    let error = Infinity;

    for (let pass = 0; pass < 12; pass += 1) {
      const landed = project(swingEast, swingNorth);
      if (!landed) break;
      const errorX = targetX - landed[0];
      const errorY = targetY - landed[1];
      const distanceToTarget = Math.hypot(errorX, errorY);
      if (distanceToTarget < error) {
        error = distanceToTarget;
        bestEast = swingEast;
        bestNorth = swingNorth;
      }
      if (error < 0.004) break;

      // The sensitivity shifts a lot across the sphere, so the Jacobian is
      // rebuilt every pass rather than reused from the starting point.
      const alongEast = project(swingEast + probe, swingNorth);
      const alongNorth = project(swingEast, swingNorth + probe);
      if (!alongEast || !alongNorth) break;
      const exx = (alongEast[0] - landed[0]) / probe;
      const exy = (alongEast[1] - landed[1]) / probe;
      const nyx = (alongNorth[0] - landed[0]) / probe;
      const nyy = (alongNorth[1] - landed[1]) / probe;
      const det = exx * nyy - nyx * exy;
      if (Math.abs(det) < 1e-6) break;

      let stepEast = (nyy * errorX - nyx * errorY) / det;
      let stepNorth = (exx * errorY - exy * errorX) / det;
      const stepLength = Math.hypot(stepEast, stepNorth);
      if (stepLength > 0.25) {
        stepEast *= 0.25 / stepLength;
        stepNorth *= 0.25 / stepLength;
      }
      swingEast += stepEast;
      swingNorth += stepNorth;
      // Past this the eye would swing around the limb and lose the point.
      const reach = Math.hypot(swingEast, swingNorth);
      if (reach > 0.95) {
        swingEast *= 0.95 / reach;
        swingNorth *= 0.95 / reach;
      }
    }

    project(bestEast, bestNorth);
    return { direction: direction.clone(), error };
  }

  /**
   * First framing the geometry can actually deliver. Callers hand over targets
   * in preference order; anything the solve cannot reach is skipped rather than
   * silently dropping the subject somewhere arbitrary.
   */
  #chooseFraming(normal, distance, fovDeg, candidates) {
    let fallback = null;
    for (const candidate of candidates) {
      const solved = this.#framedDirection(normal, distance, fovDeg, candidate);
      if (solved.error < 0.03) return candidate;
      if (!fallback || solved.error < fallback.error) fallback = { candidate, error: solved.error };
    }
    return fallback ? fallback.candidate : null;
  }

  #disposeStoryRoute() {
    if (!this.storyRoute) return;
    this.scene.remove(this.storyRoute);
    for (const child of this.storyRoute.children) {
      child.geometry.dispose();
      child.material.dispose();
    }
    this.storyRoute = null;
  }

  #buildStoryRoute(from, to, duration) {
    this.#disposeStoryRoute();
    if (!from?.vec || !to?.vec) return;

    const start = from.vec.clone().normalize();
    const end = to.vec.clone().normalize();
    const dot = THREE.MathUtils.clamp(start.dot(end), -1, 1);
    let axis = new THREE.Vector3().crossVectors(start, end);
    if (axis.lengthSq() < 1e-6) {
      axis = new THREE.Vector3(0, 1, 0).cross(start);
      if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    }
    axis.normalize();
    const angle = Math.acos(dot);
    const segments = 96;
    const points = [];
    for (let index = 0; index <= segments; index += 1) {
      const progress = index / segments;
      const lift = Math.sin(Math.PI * progress) * 0.115;
      points.push(
        start
          .clone()
          .applyAxisAngle(axis, angle * progress)
          .multiplyScalar(GLOBE_RADIUS * 1.022 + lift)
      );
    }

    const baseGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const traceGeometry = baseGeometry.clone();
    traceGeometry.setDrawRange(0, 2);
    const base = new THREE.Line(
      baseGeometry,
      new THREE.LineBasicMaterial({
        color: 0x42bedd,
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const trace = new THREE.Line(
      traceGeometry,
      new THREE.LineBasicMaterial({
        color: 0xb8f5ff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const traveller = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 12, 8),
      new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    traveller.position.copy(points[0]);

    const group = new THREE.Group();
    base.renderOrder = 6;
    trace.renderOrder = 7;
    traveller.renderOrder = 8;
    group.add(base, trace, traveller);
    group.userData = {
      base,
      began: performance.now(),
      duration,
      points,
      trace,
      traveller,
    };
    this.storyRoute = group;
    this.scene.add(group);
  }

  /**
   * Pulls out of one chapter, follows a luminous great-circle route, then
   * settles into the framing reserved for the next narrated epicentre.
   */
  journeyTo(from, quake, options = {}) {
    if (!quake?.vec) return;
    const {
      distanceScale = 0.62,
      duration = 2600,
      fov = 34,
      framing = null,
      dolly = 0,
      reducedMotion = false,
    } = options;
    if (reducedMotion || !from?.vec) {
      this.setSoloFocus(quake);
      this.focusOn(quake, {
        distanceScale,
        duration: reducedMotion ? Math.min(duration, 450) : duration,
        fov,
        framing,
        dolly,
      });
      return;
    }

    this.cameraTween = null;
    this.storyShot = null;
    this.controls.autoRotate = false;
    this.controls.enabled = false;
    if (this.focusRing) {
      this.scene.remove(this.focusRing);
      this.focusRing.geometry.dispose();
      this.focusRing.material.dispose();
      this.focusRing = null;
    }

    const normal = quake.vec.clone().normalize();
    const distance = Math.max(this.controls.minDistance * 1.35, this.#fitDistance() * distanceScale);
    const candidates = Array.isArray(framing) ? framing : framing ? [framing] : [];
    const chosen = candidates.length
      ? this.#chooseFraming(normal, distance, fov, candidates)
      : null;
    const endDirection = chosen
      ? this.#framedDirection(normal, distance, fov, chosen).direction
      : normal.clone();
    const startDirection = this.camera.position.clone().normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(startDirection, endDirection);
    let tangent = new THREE.Vector3().crossVectors(startDirection, endDirection);
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 1, 0).cross(startDirection);
    if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);

    this.#buildStoryRoute(from, quake, duration);
    this.setSoloFocus(quake);
    this.storyJourney = {
      began: performance.now(),
      chosen,
      dolly,
      duration,
      endDirection,
      endDistance: distance,
      endFov: fov,
      normal,
      rotation,
      startDirection,
      startDistance: this.camera.position.length(),
      startFov: this.camera.fov,
      tangent: tangent.normalize(),
    };
  }

  focusOn(quake, options = {}) {
    if (!quake?.vec) return;
    const {
      distanceScale = 0.72,
      duration = 1500,
      fov = 38,
      framing = null,
      dolly = 0,
    } = options;
    this.controls.autoRotate = false;
    const start = this.camera.position.clone();
    const distance = Math.max(this.controls.minDistance * 1.35, this.#fitDistance() * distanceScale);
    const normal = quake.vec.clone().normalize();
    const candidates = Array.isArray(framing) ? framing : framing ? [framing] : null;
    const chosen = candidates?.length
      ? this.#chooseFraming(normal, distance, fov, candidates)
      : null;
    const direction = chosen
      ? this.#framedDirection(normal, distance, fov, chosen).direction
      : normal.clone();
    // Holding the framing keeps the subject pinned there while the shot pushes
    // in, instead of letting it drift out from under the lens. The choice is
    // made once so the held shot cannot flip between candidates mid-chapter.
    this.storyShot = chosen ? { normal, framing: chosen, dolly } : null;
    const end = direction.multiplyScalar(distance);
    this.cameraTween = {
      start,
      end,
      startFov: this.camera.fov,
      endFov: fov,
      began: performance.now(),
      duration,
    };

    if (this.focusRing) {
      this.scene.remove(this.focusRing);
      this.focusRing.geometry.dispose();
      this.focusRing.material.dispose();
    }

    const color = this.colorModeTarget > 0.5 ? depthColor(quake.depth) : magColor(quake.mag);
    this.focusRing = new THREE.Mesh(
      new THREE.RingGeometry(0.018, 0.024, 64),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.focusRing.position.copy(normal.clone().multiplyScalar(GLOBE_RADIUS * 1.013));
    this.focusRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    this.focusRing.userData.began = performance.now();
    this.scene.add(this.focusRing);
  }

  /**
   * A three-act country fly-by: pull out, bank across the shortest great-circle
   * route, then dive toward the selected country as the lens compresses.
   */
  flyToLocation(lat, lon, { duration = 3200, countryCode = null } = {}) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    this.clearFocus();
    this.clearCountryFocus();
    this.controls.autoRotate = false;
    this.controls.enabled = false;

    const target = latLonToVec3(lat, lon, 1).normalize();
    const start = this.camera.position.clone();
    const startDirection = start.clone().normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(startDirection, target);
    let tangent = new THREE.Vector3(0, 1, 0).cross(target);
    if (tangent.lengthSq() < 0.001) tangent = new THREE.Vector3(1, 0, 0);

    this.countryFlight = {
      began: performance.now(),
      duration,
      start,
      startDirection,
      target,
      rotation,
      tangent: tangent.normalize(),
      startFov: this.camera.fov,
      fit: this.#fitDistance(38),
    };
    if (countryCode) this.#makeCountryOutline(countryCode, duration);
  }

  #makeCountryOutline(countryCode, duration) {
    const polygons = this.countryBorderData?.[countryCode];
    if (!polygons) return false;

    const segmentData = [];
    let totalLength = 0;
    for (const polygon of polygons) {
      for (const ring of polygon) {
        for (let i = 1; i < ring.length; i++) {
          const [lonA, latA] = ring[i - 1];
          const [lonB, latB] = ring[i];
          if (Math.abs(lonB - lonA) > 45) continue;
          const a = latLonToVec3(latA, lonA, GLOBE_RADIUS * 1.014);
          const b = latLonToVec3(latB, lonB, GLOBE_RADIUS * 1.014);
          const length = a.distanceTo(b);
          segmentData.push({ a, b, start: totalLength, length });
          totalLength += length;
        }
      }
    }
    if (!segmentData.length || totalLength <= 0) return false;

    const positions = new Float32Array(segmentData.length * 6);
    const progress = new Float32Array(segmentData.length * 2);
    segmentData.forEach((segment, index) => {
      positions.set(segment.a.toArray(), index * 6);
      positions.set(segment.b.toArray(), index * 6 + 3);
      progress[index * 2] = segment.start / totalLength;
      progress[index * 2 + 1] = (segment.start + segment.length) / totalLength;
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aProgress", new THREE.BufferAttribute(progress, 1));

    const uniforms = {
      uReveal: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: this.dataReveal },
    };
    const group = new THREE.Group();
    const base = new THREE.LineSegments(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: COUNTRY_BORDER_VERT,
        fragmentShader: COUNTRY_BORDER_BASE_FRAG,
        uniforms,
        transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    const glow = new THREE.LineSegments(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: COUNTRY_BORDER_VERT,
        fragmentShader: COUNTRY_BORDER_GLOW_FRAG,
        uniforms: {
          uReveal: uniforms.uReveal,
          uTime: uniforms.uTime,
          uOpacity: uniforms.uOpacity,
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    base.renderOrder = 5;
    glow.renderOrder = 6;
    group.add(base, glow);
    group.userData = { began: performance.now(), duration, geometry, uniforms, countryCode };
    this.countryOutline = group;
    this.scene.add(group);
    return true;
  }

  clearCountryFocus() {
    this.countryFlight = null;
    this.controls.enabled = true;
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    if (!this.countryOutline) return;
    this.scene.remove(this.countryOutline);
    this.countryOutline.userData.geometry.dispose();
    for (const child of this.countryOutline.children) child.material.dispose();
    this.countryOutline = null;
  }

  /**
   * Marks the one event under discussion, whether a story chapter is narrating
   * it or the visitor selected it. Every other animated beacon stands down so
   * there is no question which dot is meant; static markers stay for context.
   */
  setSoloFocus(quake) {
    this.soloFocus = quake?.vec ? quake : null;
    const soloed = Boolean(this.soloFocus);
    if (this.pulses) this.pulses.visible = !soloed;
    if (this.sequenceHalos) this.sequenceHalos.visible = !soloed;
    this.#buildSoloBeacon(this.soloFocus);
  }

  #buildSoloBeacon(quake) {
    if (this.soloBeacon) {
      this.scene.remove(this.soloBeacon);
      for (const child of this.soloBeacon.children) {
        child.geometry.dispose();
        child.material.dispose();
      }
      this.soloBeacon = null;
    }
    if (!quake) return;

    const color = this.colorModeTarget > 0.5 ? depthColor(quake.depth) : magColor(quake.mag);
    const layer = (geometry, opacity) =>
      new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );

    const core = layer(new THREE.CircleGeometry(0.013, 32), 0.95);
    const collar = layer(new THREE.RingGeometry(0.019, 0.023, 48), 0.55);
    const ripple = layer(new THREE.RingGeometry(0.02, 0.026, 64), 0.6);

    const group = new THREE.Group();
    group.add(core, collar, ripple);
    group.userData = { core, collar, ripple, began: performance.now() };

    const normal = quake.vec.clone().normalize();
    group.position.copy(normal.clone().multiplyScalar(GLOBE_RADIUS * 1.016));
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    group.renderOrder = 7;
    this.soloBeacon = group;
    this.scene.add(group);
  }

  clearComparison() {
    if (!this.comparisonGroup) return;
    this.scene.remove(this.comparisonGroup);
    this.comparisonGroup.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) {
        for (const material of object.material) material.dispose();
      } else {
        object.material?.dispose();
      }
    });
    this.comparisonGroup = null;
  }

  #comparisonMarker(quake, color) {
    const normal = quake.vec.clone().normalize();
    const material = (opacity) => new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.012, 28), material(0.95));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.027, 48), material(0.82));
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.034, 56), material(0.28));
    const marker = new THREE.Group();
    marker.add(core, ring, halo);
    marker.position.copy(normal.multiplyScalar(GLOBE_RADIUS * 1.018));
    marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), quake.vec.clone().normalize());
    marker.renderOrder = 8;
    marker.userData = { core, ring, halo };
    return marker;
  }

  #comparisonArc(first, second, colorA, colorB) {
    const start = first.vec.clone().normalize();
    const end = second.vec.clone().normalize();
    const dot = THREE.MathUtils.clamp(start.dot(end), -1, 1);
    let axis = new THREE.Vector3().crossVectors(start, end);
    if (axis.lengthSq() < 1e-6) {
      axis = new THREE.Vector3(0, 1, 0).cross(start);
      if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    }
    axis.normalize();
    const angle = Math.acos(dot);
    const points = [];
    const colors = [];
    const segments = 112;
    for (let index = 0; index <= segments; index += 1) {
      const progress = index / segments;
      const lift = Math.sin(Math.PI * progress) * 0.09;
      points.push(
        start
          .clone()
          .applyAxisAngle(axis, angle * progress)
          .multiplyScalar(GLOBE_RADIUS * 1.024 + lift)
      );
      const color = colorA.clone().lerp(colorB, progress);
      colors.push(color.r, color.g, color.b);
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const arc = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    arc.renderOrder = 7;
    return arc;
  }

  setComparison(first, second = null, { focus = true, framing = null } = {}) {
    this.clearComparison();
    if (!first?.vec) return;

    const eventColor = (quake) =>
      this.colorModeTarget > 0.5 ? depthColor(quake.depth) : magColor(quake.mag);
    const firstColor = eventColor(first);
    const secondColor = second?.vec ? eventColor(second) : null;
    const group = new THREE.Group();
    const markerA = this.#comparisonMarker(first, firstColor);
    group.add(markerA);
    let markerB = null;
    if (second?.vec) {
      markerB = this.#comparisonMarker(second, secondColor);
      group.add(this.#comparisonArc(first, second, firstColor, secondColor), markerB);
    }
    group.userData = { began: performance.now(), markerA, markerB };
    this.comparisonGroup = group;
    this.scene.add(group);

    if (focus && second?.vec) this.focusComparison(first, second, { framing });
    else if (focus) this.focusComparison(first, first, { duration: 900, framing });
  }

  /**
   * Frames both compared events at once. `framing` is the normalised device
   * coordinate the pair's midpoint should land on, which is how the comparison
   * panel keeps the two markers out from underneath itself.
   */
  focusComparison(first, second, { duration = 1600, framing = null } = {}) {
    if (!first?.vec || !second?.vec) return;
    this.cameraTween = null;
    this.storyShot = null;
    this.controls.autoRotate = false;

    const a = first.vec.clone().normalize();
    const b = second.vec.clone().normalize();
    const angle = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
    const midpoint = a.clone().add(b);
    if (midpoint.lengthSq() < 1e-5) midpoint.copy(a);
    midpoint.normalize();
    const fit = this.#fitDistance(42);
    const spread = Math.min(1, angle / Math.PI);
    // Off-centre framing swings the eye, so pull back a little to keep the far
    // event from sliding behind the limb.
    const distance = fit * THREE.MathUtils.lerp(0.7, 1.18, spread) * (framing ? 1.12 : 1);

    // Widely separated pairs cannot be pushed far off centre without losing one
    // of them over the horizon, so the offset is eased back until both hold.
    let direction = midpoint;
    if (framing) {
      for (const scale of [1, 0.66, 0.4, 0.2]) {
        const solved = this.#framedDirection(
          midpoint,
          distance,
          42,
          { x: (framing.x ?? 0) * scale, y: (framing.y ?? 0) * scale }
        );
        if (solved.error > 0.12) continue;
        if (solved.direction.dot(a) > 0.2 && solved.direction.dot(b) > 0.2) {
          direction = solved.direction;
          break;
        }
      }
    }
    this.cameraTween = {
      start: this.camera.position.clone(),
      end: direction.clone().multiplyScalar(distance),
      startFov: this.camera.fov,
      endFov: 42,
      began: performance.now(),
      duration,
    };
  }

  clearFocus() {
    this.cameraTween = null;
    this.storyShot = null;
    this.storyJourney = null;
    this.controls.enabled = true;
    this.camera.up.set(0, 1, 0);
    this.#disposeStoryRoute();
    if (this.focusRing) {
      this.scene.remove(this.focusRing);
      this.focusRing.geometry.dispose();
      this.focusRing.material.dispose();
      this.focusRing = null;
    }
    this.setSoloFocus(null);
  }

  project(vec) {
    const p = vec.clone().project(this.camera);
    return {
      x: (p.x * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (-p.y * 0.5 + 0.5) * this.canvas.clientHeight,
    };
  }

  /** Distance at which the globe fits the tighter of the two field-of-view axes. */
  #fitDistance(fovDeg = this.camera.fov) {
    const vFov = fovDeg * DEG;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    return (GLOBE_RADIUS * 1.45) / Math.sin(Math.min(vFov, hFov) / 2);
  }

  #pixelScale() {
    const h = this.renderer.domElement.height;
    return h / (2 * Math.tan((this.camera.fov * DEG) / 2));
  }

  #applyPixelScale() {
    const scale = this.#pixelScale();
    for (const obj of [this.markers, this.pulses, this.landDots, this.sequenceHalos, this.feltLayer]) {
      if (obj) obj.material.uniforms.uPixelScale.value = scale;
    }
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const fit = this.#fitDistance();
    this.controls.minDistance = fit * 0.4;
    this.controls.maxDistance = fit * 2.4;

    if (this.introActive) {
      // The intro flies far outside the orbit limits; leave its camera alone.
    } else if (!this.fitted) {
      this.camera.position.setLength(fit);
      this.fitted = true;
    } else {
      const d = this.camera.position.length();
      const clamped = THREE.MathUtils.clamp(d, this.controls.minDistance, this.controls.maxDistance);
      if (clamped !== d) this.camera.position.setLength(clamped);
    }

    this.#applyPixelScale();
  }

  render() {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    const t = this.elapsed;

    if (this.pulses) this.pulses.material.uniforms.uTime.value = t;
    if (this.plateParticles) this.plateParticles.material.uniforms.uTime.value = t;
    if (this.sequenceHalos) this.sequenceHalos.material.uniforms.uTime.value = t;

    if (this.landDots) {
      const u = this.landDots.material.uniforms;
      u.uTime.value = t;
      // Dots appear mid-intro, so ease them in rather than popping the cloud on.
      u.uOpacity.value = Math.min(1, u.uOpacity.value + dt * 1.8);
    }
    if (this.night !== this.nightTarget) {
      this.night = THREE.MathUtils.lerp(this.night, this.nightTarget, 0.06);
      if (Math.abs(this.night - this.nightTarget) < 0.002) this.night = this.nightTarget;
      this.shell.material.uniforms.uNight.value = this.night;
      this.atmosphere.material.uniforms.uNight.value = this.night;
      if (this.landDots) this.landDots.material.uniforms.uNight.value = this.night;
    }

    this.colorMode = THREE.MathUtils.lerp(this.colorMode, this.colorModeTarget, 0.075);
    if (Math.abs(this.colorMode - this.colorModeTarget) < 0.001) {
      this.colorMode = this.colorModeTarget;
    }
    if (this.markers) this.markers.material.uniforms.uColorMode.value = this.colorMode;

    if (this.storyJourney && !this.introActive) {
      const journey = this.storyJourney;
      const raw = THREE.MathUtils.clamp(
        (performance.now() - journey.began) / journey.duration,
        0,
        1
      );
      const eased = raw < 0.5
        ? 4 * raw * raw * raw
        : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const rotation = new THREE.Quaternion().identity().slerp(journey.rotation, eased);
      const direction = journey.startDirection.clone().applyQuaternion(rotation).normalize();
      const bank = Math.sin(Math.PI * raw);
      direction.applyAxisAngle(journey.tangent, bank * 0.055).normalize();

      const cruiseDistance = Math.max(
        journey.startDistance,
        journey.endDistance,
        this.#fitDistance(48) * 0.78
      );
      const distance = raw < 0.38
        ? THREE.MathUtils.lerp(
            journey.startDistance,
            cruiseDistance,
            1 - Math.pow(1 - raw / 0.38, 3)
          )
        : THREE.MathUtils.lerp(
            cruiseDistance,
            journey.endDistance,
            THREE.MathUtils.smoothstep(raw, 0.38, 1)
          );
      const fov = journey.startFov +
        (48 - journey.startFov) * Math.sin(Math.PI * raw) +
        (journey.endFov - journey.startFov) * eased;

      this.camera.position.copy(direction.multiplyScalar(distance));
      const viewDirection = this.camera.position.clone().normalize().negate();
      this.camera.up.set(0, 1, 0).applyAxisAngle(viewDirection, bank * 0.11);
      this.camera.lookAt(0, 0, 0);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();

      if (raw >= 1) {
        this.camera.position.copy(journey.endDirection.clone().multiplyScalar(journey.endDistance));
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(0, 0, 0);
        this.camera.fov = journey.endFov;
        this.camera.updateProjectionMatrix();
        this.storyShot = journey.chosen
          ? {
              normal: journey.normal,
              framing: journey.chosen,
              dolly: journey.dolly,
            }
          : null;
        this.controls.enabled = true;
        this.storyJourney = null;
      }
    } else if (this.countryFlight && !this.introActive) {
      const flight = this.countryFlight;
      const raw = THREE.MathUtils.clamp(
        (performance.now() - flight.began) / flight.duration,
        0,
        1
      );
      const p = raw < 0.5
        ? 4 * raw * raw * raw
        : 1 - Math.pow(-2 * raw + 2, 3) / 2;

      // Quaternion interpolation guarantees the short route around the globe.
      const q = new THREE.Quaternion().identity().slerp(flight.rotation, p);
      const direction = flight.startDirection.clone().applyQuaternion(q).normalize();
      // The transient sideways offset and camera roll turn a functional zoom
      // into a banked orbital pass. Both return exactly to zero on arrival.
      const bankEnvelope = Math.sin(Math.PI * raw);
      direction.applyAxisAngle(flight.tangent, bankEnvelope * 0.16).normalize();

      let distance;
      let fov;
      if (raw < 0.28) {
        const phase = raw / 0.28;
        const eased = 1 - Math.pow(1 - phase, 3);
        distance = THREE.MathUtils.lerp(flight.start.length(), flight.fit * 1.24, eased);
        fov = THREE.MathUtils.lerp(flight.startFov, 60, eased);
      } else {
        const phase = (raw - 0.28) / 0.72;
        const eased = phase * phase * (3 - 2 * phase);
        distance = THREE.MathUtils.lerp(flight.fit * 1.24, flight.fit * 0.56, eased);
        fov = THREE.MathUtils.lerp(60, 31, eased);
      }

      this.camera.position.copy(direction.multiplyScalar(distance));
      const viewDirection = this.camera.position.clone().normalize().negate();
      this.camera.up.set(0, 1, 0).applyAxisAngle(viewDirection, bankEnvelope * 0.24);
      this.camera.lookAt(0, 0, 0);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();

      if (raw >= 1) {
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(0, 0, 0);
        this.controls.enabled = true;
        this.countryFlight = null;
      }
    } else if (this.cameraTween && !this.introActive) {
      const elapsed = (performance.now() - this.cameraTween.began) / this.cameraTween.duration;
      const p = THREE.MathUtils.clamp(elapsed, 0, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      const startDirection = this.cameraTween.start.clone().normalize();
      const endDirection = this.cameraTween.end.clone().normalize();
      const direction = startDirection.lerp(endDirection, eased).normalize();
      const distance = THREE.MathUtils.lerp(
        this.cameraTween.start.length(),
        this.cameraTween.end.length(),
        eased
      );
      this.camera.position.copy(direction.multiplyScalar(distance));
      if (this.cameraTween.startFov !== undefined) {
        this.camera.fov = THREE.MathUtils.lerp(
          this.cameraTween.startFov,
          this.cameraTween.endFov,
          eased
        );
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(0, 0, 0);
      if (p >= 1) this.cameraTween = null;
    } else if (this.storyShot && !this.introActive) {
      // The held shot creeps inward, and a closer eye throws the subject
      // further off centre, so re-solve the framing rather than just scaling.
      const shot = this.storyShot;
      const distance = shot.dolly
        ? Math.max(this.controls.minDistance, this.camera.position.length() * (1 - dt * shot.dolly))
        : this.camera.position.length();
      const solved = this.#framedDirection(shot.normal, distance, this.camera.fov, shot.framing);
      this.camera.position.copy(solved.direction.multiplyScalar(distance));
      this.camera.lookAt(0, 0, 0);
    }

    if (this.countryOutline) {
      const age = (performance.now() - this.countryOutline.userData.began) / 1000;
      const flightSeconds = Math.max(0.001, this.countryOutline.userData.duration / 1000);
      const reveal = THREE.MathUtils.smoothstep(age, flightSeconds * 0.18, flightSeconds * 0.9);
      for (const child of this.countryOutline.children) {
        child.material.uniforms.uReveal.value = reveal;
        child.material.uniforms.uTime.value = t;
      }
    }

    if (this.focusRing) {
      const age = (performance.now() - this.focusRing.userData.began) / 1000;
      const cycle = age % 1.8;
      const scale = 1 + cycle * 5.5;
      this.focusRing.scale.setScalar(scale);
      this.focusRing.material.opacity = Math.max(0, 1 - cycle / 1.8) * 0.8;
    }

    if (this.soloBeacon) {
      const { core, collar, ripple, began } = this.soloBeacon.userData;
      const age = (performance.now() - began) / 1000;
      const breath = Math.sin(age * 3.4);
      core.scale.setScalar(1 + breath * 0.12);
      core.material.opacity = 0.82 + breath * 0.14;
      collar.material.opacity = 0.42 + breath * 0.16;
      // Half a cycle behind the focus ring, so the epicentre reads as a steady
      // heartbeat instead of a single blink every 1.8 seconds.
      const cycle = (age + 0.9) % 1.8;
      ripple.scale.setScalar(1 + cycle * 4.2);
      ripple.material.opacity = Math.max(0, 1 - cycle / 1.8) * 0.5;
    }

    if (this.storyRoute) {
      const { base, began, duration, points, trace, traveller } = this.storyRoute.userData;
      const progress = THREE.MathUtils.clamp((performance.now() - began) / duration, 0, 1);
      const pointIndex = Math.min(points.length - 1, Math.floor(progress * (points.length - 1)));
      trace.geometry.setDrawRange(0, Math.max(2, pointIndex + 1));
      traveller.position.copy(points[pointIndex]);
      traveller.scale.setScalar(0.75 + Math.sin(progress * Math.PI * 10) * 0.2);
      const fade = progress < 0.82 ? 1 : 1 - THREE.MathUtils.smoothstep(progress, 0.82, 1);
      base.material.opacity = 0.13 * fade;
      trace.material.opacity = 0.92 * fade;
      traveller.material.opacity = fade;
      if (progress >= 1) this.#disposeStoryRoute();
    }

    if (!this.introActive) this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
