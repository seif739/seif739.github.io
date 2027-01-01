/* Horizon hero · one shared WebGL canvas for Terra (night-side Earth) and Lumen (captured-light pearl). */
import { PEARL_LIGHT_GLSL } from "../../projects/lumen-well/js/pearl-light.js?v=1";

const card = document.getElementById("heroStage");
const launch = document.getElementById("heroLaunch");
const canvas = document.getElementById("heroScene");
const sideQuery = matchMedia("(min-width: 1025px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const ASSETS = "assets/hero/";
const CAM_Z = 12;
const FOV = 30;
const INTRO_DONE_AT = 3.8;

const WORLD_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vUv = uv;
  vObj = position;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const GLOBE_FRAG = /* glsl */ `
uniform sampler2D uNight;
uniform sampler2D uWater;
uniform float uWaterBright;
uniform float uGlow;
uniform float uReveal;
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float m = texture2D(uWater, vUv).r;
  float water = smoothstep(0.3, 0.7, mix(1.0 - m, m, uWaterBright));
  float ndl = dot(n, uSun);
  float day = smoothstep(-0.2, 0.6, ndl);

  vec3 land = vec3(0.085, 0.112, 0.104);
  vec3 ocean = vec3(0.01, 0.028, 0.042);
  vec3 col = mix(land, ocean, water) * (0.4 + 1.7 * day);

  vec2 g = abs(fract(vUv * vec2(36.0, 18.0)) - 0.5);
  vec2 fw = fwidth(vUv * vec2(36.0, 18.0));
  float grid = 1.0 - min(min(g.x / fw.x, g.y / fw.y) * 0.9, 1.0);
  col += vec3(0.5, 0.8, 0.75) * grid * 0.035 * (1.0 - day * 0.5);

  float lum = texture2D(uNight, vUv).r;
  float city = smoothstep(0.24, 0.75, lum);
  col += vec3(1.0, 0.7, 0.38) * city * (1.0 - day) * 1.9;
  col += vec3(0.5, 0.62, 0.6) * smoothstep(0.12, 0.3, lum) * 0.035 * (1.0 - water);

  float term = exp(-pow(ndl * 6.0, 2.0));
  col += vec3(0.9, 0.55, 0.3) * term * 0.05 * (1.0 - water);

  vec3 h = normalize(uSun + v);
  col += vec3(0.6, 0.8, 0.82) * pow(max(dot(n, h), 0.0), 60.0) * water * day * 0.8;

  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  col += vec3(0.32, 0.8, 1.0) * fres * (0.12 + 0.55 * day) * uGlow;
  gl_FragColor = vec4(col * uReveal, 1.0);
}`;

const ATMOS_FRAG = /* glsl */ `
uniform vec3 uCenter;
uniform float uR;
uniform float uRs;
uniform vec3 uSun;
uniform float uGlow;
varying vec3 vPosW;
void main() {
  vec3 rd = normalize(vPosW - cameraPosition);
  vec3 oc = uCenter - cameraPosition;
  float along = dot(oc, rd);
  vec3 cp = cameraPosition + rd * along;
  float b = length(cp - uCenter);
  float t = clamp((uRs - b) / (uRs - uR), 0.0, 1.0);
  float glow = pow(t, 2.6);
  float sun = dot(normalize(cp - uCenter), uSun) * 0.5 + 0.5;
  vec3 col = mix(vec3(0.06, 0.26, 0.5), vec3(0.5, 0.9, 1.0), sun) * glow * (0.22 + sun * 0.7) * uGlow;
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

const QUAKE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float ph = fract(uTime * 0.4 + uSeed);
  float ring = smoothstep(0.09, 0.0, abs(d - ph)) * (1.0 - ph);
  float core = smoothstep(0.24, 0.0, d);
  vec3 c = vec3(1.0, 0.62, 0.32);
  vec3 o = c * (ring * 0.8 + core * 1.5);
  gl_FragColor = vec4(o, clamp(max(o.r, max(o.g, o.b)), 0.0, 1.0));
}`;

// Matches the Lumen Well "captured light" pearl: smoky teal glass holding the shared
// ribbon-and-core interior, a warm key from the upper left, and a warm edge glow.
// uForm drives the opening: at 0 only the captured light is visible, then the glass
// condenses around it from the rim inward. Output is premultiplied, opaque once formed.
const MARBLE_FRAG = /* glsl */ `
uniform float uHover;
uniform float uTime;
uniform float uForm;
uniform vec3 uCamObj;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${PEARL_LIGHT_GLSL}
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  vec3 key = normalize(vec3(-0.72, 0.52, 0.46));
  vec3 rimDir = normalize(vec3(0.75, 0.12, -0.65));

  float wrap = clamp((dot(n, key) + 0.25) / 1.25, 0.0, 1.0);
  vec3 body = vec3(0.07, 0.11, 0.125) * (0.45 + 0.75 * wrap);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 rf = reflect(-v, n);
  vec3 env = mix(vec3(0.05, 0.08, 0.1), vec3(0.75, 0.86, 0.9), smoothstep(-0.2, 0.9, rf.y));
  env += vec3(1.0, 0.95, 0.85) * smoothstep(0.86, 0.97, dot(rf, key)) * 2.2;

  vec3 inner = pearlLight(vObj, uCamObj, uTime, uHover);
  vec3 col = body * (1.0 - fres) + env * fres;
  col += inner * (1.0 - fres * 0.6) * 1.3;
  col += vec3(1.0, 0.8, 0.52) * pow(1.0 - ndv, 2.4) * (0.32 + uHover * 0.2);
  col += vec3(0.35, 0.8, 1.0) * pow(1.0 - ndv, 3.0) * smoothstep(-0.4, 0.6, dot(n, rimDir)) * 0.45;

  vec3 h = normalize(key + v);
  col += vec3(1.0) * pow(max(dot(n, h), 0.0), 700.0) * 3.0;
  col = col / (1.0 + col * 0.22);

  float edge = pow(1.0 - ndv, 0.7);
  float shell = smoothstep(0.0, 0.35, uForm * 1.5 - (1.0 - edge) * 0.5);
  vec3 glow = inner * (1.3 + (1.0 - uForm) * 2.4);
  glow = glow / (1.0 + glow * 0.22);
  float glowA = clamp(dot(glow, vec3(0.3, 0.5, 0.2)) * 1.6, 0.0, 1.0);
  gl_FragColor = vec4(mix(glow, col, shell), max(shell, glowA));
}`;

const QUAKES = [
  [36, 140], [-33, -71], [61, -150], [38, 37], [-2, 120], [36, -120], [64, -19], [19, -99],
];

const FORM_DUR = .68;
const MAX_DPR = 1.5;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutQuart = (x) => 1 - Math.pow(1 - x, 4);
const easeInOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
const easeOutBack = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
const phase = (t, start, dur) => clamp((t - start) / dur, 0, 1);
function spring(s, target, dt, k = 140, c = 16) {
  s.v += ((target - s.x) * k - s.v * c) * dt;
  s.x += s.v * dt;
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/* Ignite the worlds under the two flares. Normal launch covers skipped intros. */
function whenLaunched(cb) {
  const ready = () => card.classList.contains("is-igniting") || !launch || launch.classList.contains("is-playing");
  if (ready()) return cb();
  const mo = new MutationObserver(() => {
    if (!ready()) return;
    mo.disconnect();
    cb();
  });
  const options = { attributes: true, attributeFilter: ["class"] };
  mo.observe(launch, options);
  mo.observe(card, options);
}

function revealWithoutScene() {
  card.classList.add("no-webgl");
  whenLaunched(() => card.classList.add("is-loaded", "is-wired", "is-intro-done"));
}

async function init() {
  if (!card || !canvas) return;
  if (!hasWebGL()) { revealWithoutScene(); return; }

  let THREE;
  try {
    THREE = await import("three");
  } catch {
    revealWithoutScene();
    return;
  }

  function latLonToVec(lat, lon) {
    const phi = ((lon + 180) / 360) * Math.PI * 2;
    const theta = ((90 - lat) / 180) * Math.PI;
    return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
  }

  function brightIsWater(img) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 32;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, 64, 32);
    const d = ctx.getImageData(0, 0, 64, 32).data;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 127) bright++;
    return bright > d.length / 8;
  }

  function radialTexture(stops) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, color] of stops) g.addColorStop(at, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const haloTexture = () => radialTexture([[0, "rgba(240,188,112,.46)"], [0.38, "rgba(140,214,208,.12)"], [1, "rgba(140,214,208,0)"]]);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  } catch {
    revealWithoutScene();
    return;
  }
  let dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);

  const sun = new THREE.Vector3(-0.3, 0.5, -0.85).normalize();
  const time = { value: 0 };

  const loader = new THREE.TextureLoader();
  const [night, water] = await Promise.all([
    loader.loadAsync(ASSETS + "earth-night.png?v=20261003horizon1"),
    loader.loadAsync(ASSETS + "earth-water.png?v=20261003horizon1"),
  ]).catch(() => [null, null]);
  if (!night || !water) {
    renderer.dispose();
    revealWithoutScene();
    return;
  }
  night.anisotropy = water.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // Terra
  const globeAnchor = new THREE.Group();
  const globeTilt = new THREE.Group();
  globeTilt.rotation.set(-0.38, 0, -0.16);
  const globeSpin = new THREE.Group();
  globeSpin.rotation.y = -0.9;
  globeAnchor.add(globeTilt);
  globeTilt.add(globeSpin);
  scene.add(globeAnchor);

  const globeMat = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: GLOBE_FRAG,
    uniforms: {
      uNight: { value: night },
      uWater: { value: water },
      uWaterBright: { value: brightIsWater(water.image) ? 1 : 0 },
      uGlow: { value: 1 },
      uReveal: { value: reduced ? 1 : 0.15 },
      uSun: { value: sun },
    },
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), globeMat);
  globe.userData.world = "terra";
  globeSpin.add(globe);

  const atmosMat = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: ATMOS_FRAG,
    uniforms: {
      uCenter: { value: new THREE.Vector3() },
      uR: { value: 1 },
      uRs: { value: 1.14 },
      uSun: { value: sun },
      uGlow: { value: 1 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
  });
  const atmos = new THREE.Mesh(new THREE.SphereGeometry(1.14, 96, 64), atmosMat);
  globeAnchor.add(atmos);

  const quakeGeo = new THREE.PlaneGeometry(0.06, 0.06);
  const zAxis = new THREE.Vector3(0, 0, 1);
  QUAKES.forEach(([lat, lon], i) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: WORLD_VERT,
      fragmentShader: QUAKE_FRAG,
      uniforms: { uTime: time, uSeed: { value: i * 0.37 } },
      blending: THREE.AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    });
    const q = new THREE.Mesh(quakeGeo, mat);
    const nrm = latLonToVec(lat, lon);
    q.position.copy(nrm).multiplyScalar(1.004);
    q.quaternion.setFromUnitVectors(zAxis, nrm);
    globeSpin.add(q);
  });

  // Lumen
  const marbleAnchor = new THREE.Group();
  const marbleTilt = new THREE.Group();
  marbleAnchor.add(marbleTilt);
  scene.add(marbleAnchor);

  const marbleMat = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: MARBLE_FRAG,
    uniforms: { uHover: { value: 0 }, uTime: time, uForm: { value: reduced ? 1 : 0 }, uCamObj: { value: new THREE.Vector3() } },
    transparent: true,
    premultipliedAlpha: true,
  });
  const marble = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), marbleMat);
  marble.userData.world = "lumen";
  marble.rotation.set(0.4, 0.8, 0);
  marble.renderOrder = 1;
  marbleTilt.add(marble);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTexture(),
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }));
  halo.scale.setScalar(3.6);
  halo.renderOrder = -1;
  marbleAnchor.add(halo);

  // Layout
  const L = { W: 1, H: 1, halfW: 1, halfH: 1, R: 1, gx: 0, gy: 0, gz: 0, mx: 0, my: 0, mr: 0.5, side: false };
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  function silhouetteTop(cy, cz, R) {
    const dz = CAM_Z - cz;
    const D = Math.hypot(cy, dz);
    return Math.tan(Math.atan(cy / dz) + Math.asin(Math.min(R / D, 1))) / tanHalf;
  }

  function layout() {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    L.W = rect.width;
    L.H = rect.height;
    if (canvas.width !== Math.floor(L.W * dpr) || canvas.height !== Math.floor(L.H * dpr)) {
      renderer.setSize(L.W, L.H, false);
    }
    camera.aspect = L.W / L.H;
    camera.updateProjectionMatrix();

    const aspect = L.W / L.H;
    L.side = sideQuery.matches;
    card.classList.toggle("is-side", L.side);
    L.halfH = CAM_Z * tanHalf;
    L.halfW = L.halfH * aspect;
    // Desktop: the horizon rises just below the intro copy and actions. Smaller screens: a header band above them.
    L.R = L.halfW * 1.25;
    L.gx = 0;
    L.gz = -L.R * 0.5;
    const { horizon, pearlX, pearlY } = card.worldTargets();
    const topNdc = 1 - 2 * horizon / L.H;
    let lo = -L.R * 4, hi = L.R;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (silhouetteTop(mid, L.gz, L.R) > topNdc) hi = mid; else lo = mid;
    }
    L.gy = (lo + hi) / 2;
    globeAnchor.scale.setScalar(L.R);

    L.mx = L.halfW * (2 * pearlX / L.W - 1);
    L.my = L.halfH * (1 - 2 * pearlY / L.H);
    L.mr = L.halfH * 0.17;
    atmosMat.uniforms.uR.value = L.R;
    atmosMat.uniforms.uRs.value = L.R * 1.14;
    wake();
  }

  // Interaction state
  const links = { terra: document.getElementById("heroLinkTerra"), lumen: document.getElementById("heroLinkLumen") };
  const nodes = { terra: document.getElementById("heroNodeTerra"), lumen: document.getElementById("heroNodeLumen") };
  const wires = { terra: document.getElementById("heroWireTerra"), lumen: document.getElementById("heroWireLumen") };
  const tips = { terra: document.getElementById("heroTipTerra"), lumen: document.getElementById("heroTipLumen") };

  const ptr = { x: 0, y: 0, sx: 0, sy: 0, cx: 0, cy: 0, onCanvas: false, dirty: false, ndc: new THREE.Vector2() };
  const raycaster = new THREE.Raycaster();
  let hovered = null;
  let focused = null;
  let active = null;
  let drag = null;
  let globeVel = 0;
  const marbleVel = new THREE.Vector2();
  const tilt = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } };
  const pop = { x: 1, v: 0 };
  let marbleScale = reduced ? 1 : 0;
  const glowT = { terra: 0, lumen: 0 };

  function setActive(world) {
    if (world === active) return;
    active = world;
    for (const k of ["terra", "lumen"]) {
      nodes[k].classList.toggle("is-active", k === world);
      wires[k].classList.toggle("is-active", k === world);
    }
  }

  function pick(clientX, clientY) {
    const r = card.getBoundingClientRect();
    ptr.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ptr.ndc, camera);
    const hit = raycaster.intersectObjects([marble, globe], false)[0];
    return hit ? hit.object.userData.world : null;
  }

  addEventListener("pointermove", (e) => {
    if (!inView || window.__pointerStill) return;
    const r = card.getBoundingClientRect();
    ptr.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    ptr.y = clamp(-((e.clientY - r.top) / r.height) * 2 + 1, -1, 1);
    ptr.onCanvas = e.target === canvas;
    ptr.cx = e.clientX;
    ptr.cy = e.clientY;
    ptr.dirty = true;
    wake();
  }, { passive: true });

  canvas.addEventListener("pointerleave", () => { ptr.onCanvas = false; ptr.dirty = true; wake(); });

  canvas.addEventListener("pointerdown", (e) => {
    const world = pick(e.clientX, e.clientY);
    if (!world) return;
    drag = { world, x: e.clientX, y: e.clientY, moved: 0, t0: performance.now(), lt: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("is-drag");
    wake();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    const now = performance.now();
    const edt = Math.max((now - drag.lt) / 1000, 1 / 240);
    drag.lt = now;
    if (drag.world === "terra") {
      const k = 2.4 / L.W;
      globeSpin.rotation.y += dx * k;
      globeVel = clamp((dx * k) / edt, -5, 5);
    } else {
      const k = 0.012;
      marble.rotation.y += dx * k;
      marble.rotation.x += dy * k;
      marbleVel.set(clamp((dx * k) / edt, -12, 12), clamp((dy * k) / edt, -12, 12));
    }
    wake();
  });

  function endDrag(e, cancelled) {
    if (!drag) return;
    const d = drag;
    drag = null;
    canvas.classList.remove("is-drag");
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (!cancelled && d.moved < 6 && performance.now() - d.t0 < 500) {
      window.open(links[d.world].href, "_blank", "noopener");
    }
    wake();
  }
  canvas.addEventListener("pointerup", (e) => endDrag(e, false));
  canvas.addEventListener("pointercancel", (e) => endDrag(e, true));

  for (const k of ["terra", "lumen"]) {
    links[k].addEventListener("focus", () => { focused = k; wake(); });
    links[k].addEventListener("blur", () => { focused = null; wake(); });
  }

  addEventListener("scroll", wake, { passive: true });

  // Overlay projection
  const v3 = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const globeSphere = new THREE.Sphere();
  const globeCenter = new THREE.Vector3();
  const probe = new THREE.Raycaster();
  const probeNdc = new THREE.Vector2();

  function toPx(v) {
    v3.copy(v).project(camera);
    return [(v3.x + 1) * 0.5 * L.W, (1 - v3.y) * 0.5 * L.H];
  }

  function globeHits(px, py) {
    probeNdc.set((px / L.W) * 2 - 1, -(py / L.H) * 2 + 1);
    probe.setFromCamera(probeNdc, camera);
    return probe.ray.intersectsSphere(globeSphere);
  }

  function limbY(px) {
    let lo = -L.H, hi = L.H;
    if (!globeHits(px, hi)) return hi;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (globeHits(px, mid)) hi = mid; else lo = mid;
    }
    return hi;
  }

  card.limbAt = (clientX) => {
    const r = card.getBoundingClientRect();
    return r.top + limbY(clientX - r.left);
  };

  // The overlay is rebuilt every frame; only touch the DOM when a rounded value changes.
  const written = new Map();
  const r1 = (n) => Math.round(n * 10) / 10;
  function write(el, key, value, apply) {
    const id = el.id + key;
    if (written.get(id) === value) return;
    written.set(id, value);
    apply(value);
  }
  const setAttr = (el, name, value) => write(el, name, value, (v) => el.setAttribute(name, v));
  const setStyle = (el, prop, value) => write(el, prop, value, (v) => { el.style[prop] = v; });

  function placeNode(el, x, y) {
    setStyle(el, "transform", `translate3d(${r1(x - 17)}px, ${r1(y - 17)}px, 0)`);
  }

  function placeOrb(el, cx, cy, r) {
    setStyle(el, "left", `${r1(cx - r)}px`);
    setStyle(el, "top", `${r1(cy - r)}px`);
    setStyle(el, "width", `${r1(r * 2)}px`);
    setStyle(el, "height", `${r1(r * 2)}px`);
  }

  function updateOverlay() {
    const { W, H } = L;
    globeSphere.set(globeAnchor.getWorldPosition(globeCenter), L.R);

    // The Lumen label is anchored to the layout rest position; only the wire tip follows the pearl.
    const [mx, my] = toPx(marbleAnchor.position);
    camRight.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(L.mr * Math.max(marbleScale, 0.05));
    const [rx] = toPx(v3.copy(marbleAnchor.position).add(camRight));
    const mr = Math.abs(rx - mx);
    const restY = (1 - L.my / L.halfH) * 0.5 * H;
    const restR = (L.mr / L.halfH) * 0.5 * H;
    const tx = r1(mx + mr * 0.74);
    const ty = r1(my + mr * 0.74);
    const xNL = r1(W - Math.max(W * 0.075, 30));
    const yNL = r1(clamp(restY + restR + 90, 60, H - 60));
    setAttr(wires.lumen, "d",
      `M${W} ${yNL} L${xNL} ${yNL} C${r1(xNL - (xNL - tx) * 0.7)} ${yNL} ${tx + 8} ${ty + 40} ${tx} ${ty}`);
    setAttr(tips.lumen, "cx", tx);
    setAttr(tips.lumen, "cy", ty);
    placeNode(nodes.lumen, xNL, yNL);

    const xT = r1(W * 0.2);
    const yT = r1(limbY(xT));
    const xNT = r1(W * 0.075);
    const yNT = r1(clamp(yT - 110, 60, H - 40));
    setAttr(wires.terra, "d",
      `M0 ${yNT} L${xNT} ${yNT} C${r1(xNT + (xT - xNT) * 0.7)} ${yNT} ${xT - 6} ${yT - 40} ${xT} ${yT}`);
    setAttr(tips.terra, "cx", xT);
    setAttr(tips.terra, "cy", yT);
    placeNode(nodes.terra, xNT, yNT);

    placeOrb(links.lumen, mx, my, mr * 1.15);
    const [gcx, gcy] = toPx(globeCenter);
    placeOrb(links.terra, gcx, gcy, Math.max(gcy - limbY(clamp(gcx, 0, W)), 40));
    if (!placed) {
      placed = true;
      card.classList.add("is-placed");
    }
  }

  // Loop
  let raf = 0;
  let last = 0;
  let clock = 0;
  let introStart = -1;
  let inView = true;
  let launched = false;
  let wired = false;
  let introDone = false;
  let placed = false;
  let contextLost = false;

  // Integrated GPUs struggle with a full-viewport canvas; step the resolution down if frames run long.
  let slowFrames = 0;
  let sampledFrames = 0;
  function adaptQuality(dt) {
    if (reduced || dpr <= .65) return;
    sampledFrames++;
    if (dt > 1 / 35) slowFrames++;
    const sampleSize = introDone ? 60 : 10;
    if (sampledFrames < sampleSize) return;
    if (slowFrames > sampleSize * .65) {
      dpr = Math.max(.65, dpr * .8);
      renderer.setPixelRatio(dpr);
    }
    slowFrames = sampledFrames = 0;
  }

  function wake() {
    if (raf || !launched || !inView || document.hidden || contextLost) return;
    raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    clock += dt;
    if (introStart < 0) introStart = now;
    const tIntro = (now - introStart) / 1000;
    const gE = reduced ? 1 : easeOutQuart(phase(tIntro, 0, .72));
    const lightE = reduced ? 1 : easeInOutSine(phase(tIntro, 0, .64));
    const form = reduced ? 1 : easeInOutSine(phase(tIntro, 0, FORM_DUR));
    const mE = reduced ? 1 : 0.3 + 0.7 * easeOutBack(phase(tIntro, 0, .71));
    const flash = 1 - form;
    if (!wired && (reduced || tIntro > .86)) {
      wired = true;
      card.classList.add("is-wired");
    }
    if (!introDone && (reduced || tIntro > INTRO_DONE_AT)) {
      introDone = true;
      card.classList.add("is-intro-done");
    }
    const idle = reduced ? 0 : 1;

    const follow = Math.min(dt * 3, 1);
    ptr.sx += (ptr.x - ptr.sx) * follow;
    ptr.sy += (ptr.y - ptr.sy) * follow;
    camera.position.set(ptr.sx * 0.35 * idle, ptr.sy * 0.2 * idle, CAM_Z + (1 - gE) * 1.6);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    if (ptr.dirty && !drag) {
      hovered = ptr.onCanvas ? pick(ptr.cx, ptr.cy) : null;
      canvas.classList.toggle("is-hover", !!hovered);
      ptr.dirty = false;
    }
    setActive(drag ? drag.world : hovered || focused);

    const scrollP = clamp((window.__lenis ? window.__lenis.scroll : scrollY) / Math.max(L.H, 1), 0, 1);
    globeAnchor.position.set(L.gx, L.gy - scrollP * L.R * 0.3 - (1 - gE) * L.R * 0.42, L.gz);
    globeTilt.rotation.y = (1 - gE) * 0.9;
    globeAnchor.updateMatrixWorld();
    atmosMat.uniforms.uCenter.value.setFromMatrixPosition(globeAnchor.matrixWorld);

    if (!drag || drag.world !== "terra") {
      globeSpin.rotation.y += (0.03 * idle + globeVel) * dt;
      globeVel *= Math.pow(0.06, dt);
    }
    for (const k of ["terra", "lumen"]) glowT[k] += ((active === k ? 1 : 0) - glowT[k]) * Math.min(dt * 5, 1);
    globeMat.uniforms.uGlow.value = (1 + glowT.terra * 0.7) * lightE;
    globeMat.uniforms.uReveal.value = 0.15 + 0.85 * lightE;
    atmosMat.uniforms.uGlow.value = (1 + glowT.terra * 0.8) * lightE;

    const bob = reduced ? 0 : Math.sin(clock * 0.9) * L.mr * 0.08 * form;
    marbleAnchor.position.set(L.mx, L.my + scrollP * L.halfH * 0.35 + bob, 0);
    spring(pop, active === "lumen" ? 1.07 : 1, dt);
    marbleScale = pop.x * mE;
    marbleAnchor.scale.setScalar(Math.max(L.mr * marbleScale, 0.001));
    halo.material.opacity = Math.max(Math.min(form * 1.4, 1), flash);
    halo.scale.setScalar(3.6 * (1 + flash * 1.4));
    marbleMat.uniforms.uForm.value = form;
    spring(tilt.x, -ptr.sy * 0.35 * idle, dt, 60, 10);
    spring(tilt.y, ptr.sx * 0.45 * idle, dt, 60, 10);
    marbleTilt.rotation.set(tilt.x.x, tilt.y.x, 0);
    if (!drag || drag.world !== "lumen") {
      marble.rotation.y += (0.16 * idle + glowT.lumen * 0.4 * idle + (1 - form) * 5 + marbleVel.x) * dt;
      marble.rotation.x += marbleVel.y * dt;
      marbleVel.multiplyScalar(Math.pow(0.06, dt));
    }
    marbleMat.uniforms.uHover.value = glowT.lumen;
    marbleAnchor.updateMatrixWorld();
    marble.worldToLocal(marbleMat.uniforms.uCamObj.value.copy(camera.position));

    if (!reduced) time.value = clock;

    adaptQuality(dt);
    renderer.render(scene, camera);
    updateOverlay();

    const moving = !reduced || drag || Math.abs(globeVel) > 0.002 || marbleVel.lengthSq() > 1e-5
      || Math.abs(pop.v) > 1e-3 || Math.abs(tilt.x.v) + Math.abs(tilt.y.v) > 1e-3
      || Math.abs(glowT.terra - (active === "terra" ? 1 : 0)) > 0.01
      || Math.abs(glowT.lumen - (active === "lumen" ? 1 : 0)) > 0.01;
    if (moving) wake();
  }

  canvas.addEventListener("webglcontextlost", () => {
    contextLost = true;
    card.classList.add("no-webgl");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    card.classList.remove("no-webgl");
    wake();
  });

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) wake();
  }).observe(card);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  const ro = new ResizeObserver(layout);
  ro.observe(card);
  if (launch) for (const el of launch.children) ro.observe(el);
  document.fonts?.ready.then(layout);
  layout();

  // Compile every program and upload textures while the wordmark intro still covers the page,
  // so the first hero frame does not stall on shader compilation.
  try {
    renderer.initTexture(night);
    renderer.initTexture(water);
    await renderer.compileAsync(scene, camera);
    // Exercise both fragment shaders on real geometry before ignition.
    // A corner scissor can miss the meshes and defer first-use work until the burst.
    if (document.documentElement.classList.contains("site-intro-pending")) {
      globeAnchor.scale.setScalar(L.R);
      globeAnchor.position.set(L.gx, L.gy, L.gz);
      globeAnchor.updateMatrixWorld();
      atmosMat.uniforms.uCenter.value.setFromMatrixPosition(globeAnchor.matrixWorld);
      atmosMat.uniforms.uR.value = L.R;
      atmosMat.uniforms.uRs.value = L.R * 1.14;
      marbleAnchor.position.set(L.mx, L.my, 0);
      marbleAnchor.scale.setScalar(L.mr);
      marbleAnchor.updateMatrixWorld();
      marble.worldToLocal(marbleMat.uniforms.uCamObj.value.copy(camera.position));
      renderer.render(scene, camera);
      const context = renderer.getContext();
      const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
      context.flush();
      const until = performance.now() + 700;
      while (fence && performance.now() < until &&
        context.clientWaitSync(fence, 0, 0) === context.TIMEOUT_EXPIRED) {
        await new Promise(requestAnimationFrame);
      }
      if (fence) context.deleteSync(fence);
    }
  } catch {
    // Rendering below can still compile synchronously.
  }

  whenLaunched(() => {
    launched = true;
    layout();
    canvas.classList.add("is-ready");
    card.classList.add("is-loaded");
    if (reduced) card.classList.add("is-wired", "is-intro-done");
    wake();
  });
}

if (card) {
  card.preparingWorlds = init().catch(error => {
    console.error(error);
    revealWithoutScene();
  });
}

/* Safety net: never leave the hero copy hidden if the scene is slow to load. */
if (card) {
  whenLaunched(() => {
    setTimeout(() => card.classList.add("is-loaded"), 2500);
    setTimeout(() => card.classList.add("is-wired", "is-intro-done"), 8000);
  });
}
