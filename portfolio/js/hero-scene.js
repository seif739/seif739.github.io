/* Horizon hero · one shared WebGL canvas for Terra (night-side Earth) and Lumen (captured-light pearl). */
import { createWorlds } from "./worlds.js?v=2";

const card = document.getElementById("heroStage");
const launch = document.getElementById("heroLaunch");
const canvas = document.getElementById("heroScene");
const sideQuery = matchMedia("(min-width: 1025px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const ASSETS = "assets/hero/";
const CAM_Z = 12;
const FOV = 30;
const INTRO_DONE_AT = 1.5;
const MAX_DPR = 1.5;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function spring(s, target, dt, k = 140, c = 16) {
  s.v += ((target - s.x) * k - s.v * c) * dt;
  s.x += s.v * dt;
}

/* Prepare both worlds behind the fade. Normal launch covers skipped intros. */
function whenLaunched(cb) {
  const ready = () => card.classList.contains("is-revealing") || !launch || launch.classList.contains("is-playing");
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

  let THREE;
  try {
    THREE = await import("three");
  } catch {
    revealWithoutScene();
    return;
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

  const { globeAnchor, globeTilt, globeSpin, globe, globeMat, atmosMat, marbleAnchor, marbleTilt, marble, marbleMat } =
    createWorlds(THREE, scene, { night, water, sun, time, reduced });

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
  const L = { W: 1, H: 1, halfW: 1, halfH: 1, R: 1, gx: 0, gy: 0, gz: 0, tangentY: 0, mx: 0, my: 0, mr: 0.5, side: false };
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  function layout() {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    L.W = rect.width;
    L.H = rect.height;
    if (renderer.domElement.width !== Math.floor(L.W * dpr) || renderer.domElement.height !== Math.floor(L.H * dpr)) {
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
    // The camera ray through the spark is tangent to the growing globe.
    const slope = (1 - 2 * horizon / L.H) * tanHalf;
    globeMat.uniforms.uImpact.value.set(0, 1, slope).normalize();
    L.tangentY = (CAM_Z - L.gz) * slope;
    L.gy = L.tangentY - L.R * Math.hypot(1, slope);
    L.mx = (2 * pearlX / L.W - 1) * L.halfW;
    L.my = (1 - 2 * pearlY / L.H) * L.halfH;
    marbleMat.uniforms.uImpact.value.set(-L.mx, -L.my, CAM_Z).normalize();
    L.mr = L.halfH * 0.17;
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
    // The globe can extend beyond a phone's edges. Keep its focus target
    // inside the viewport without clipping the globe on its way to the gallery.
    const left = Math.max(0, cx - r);
    setStyle(el, "left", `${r1(left)}px`);
    setStyle(el, "top", `${r1(cy - r)}px`);
    setStyle(el, "width", `${r1(Math.min(cx + r, L.W) - left)}px`);
    setStyle(el, "height", `${r1(r * 2)}px`);
  }

  function updateOverlay() {
    const { W, H } = L;
    globeSphere.set(globeAnchor.getWorldPosition(globeCenter), globeAnchor.scale.x);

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

  // Reduce fill cost only after sustained slow frames, including during formation.
  let slowFrames = 0;
  let sampledFrames = 0;
  function adaptQuality(dt) {
    if (reduced || dpr <= .55) return;
    sampledFrames++;
    if (dt > 1 / 35) slowFrames++;
    const windowSize = introDone ? 60 : 8;
    if (sampledFrames < windowSize) return;
    if (slowFrames >= windowSize * .65) {
      dpr = Math.max(.55, dpr * .76);
      renderer.setPixelRatio(dpr);
    }
    slowFrames = sampledFrames = 0;
  }

  function wake() {
    if (raf || !launched || !inView || document.hidden || contextLost) return;
    raf = requestAnimationFrame(frame);
  }

  const root = document.documentElement;
  const projects = document.getElementById("projects");
  const gallery = projects.querySelector(".work-gallery");
  const stage = projects.querySelector(".work-stage");
  const slots = [...gallery.querySelectorAll(".planet-surface")];
  const header = document.getElementById("nav");
  const mix = THREE.MathUtils.lerp;
  const smooth = THREE.MathUtils.smoothstep;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  // Convert the transformed button bounds to camera coordinates. The stage
  // carries the canvas away with it once the sticky part of the gallery ends.
  let lastPath, lastScroll;
  const invalidatePath = () => { lastPath = null; wake(); };
  const geometry = new ResizeObserver(invalidatePath);
  for (const el of [card, header, stage, projects, ...slots]) geometry.observe(el);
  gallery.addEventListener("worlds:move", invalidatePath);
  function alignWorlds() {
    if (motion.matches || !gallery.syncScroll) return null;
    if (lastPath && lastScroll === scrollY) return lastPath;
    lastScroll = scrollY;
    gallery.syncScroll();
    const nav = header.offsetHeight;
    const remaining = projects.getBoundingClientRect().top - nav;
    const p = clamp(scrollY / Math.max(1, scrollY + remaining), 0, 1);
    const t = smooth(p, 0, 1);
    const stageTop = stage.getBoundingClientRect().top;
    const origin = card.getBoundingClientRect().top;
    const [earth, pearl] = slots.map(slot => slot.getBoundingClientRect());
    const shift = Math.max(0, remaining);
    const center = earth.top + earth.height / 2 - shift;
    const top = L.side ? Math.min(0, stageTop - nav) :
      mix(origin + scrollY, center - L.H / 2, t);
    const unit = 2 * L.halfH / L.H;
    function target(rect) {
      return {
        x: (rect.left + rect.width / 2 - L.W / 2) * unit,
        y: (top + L.H / 2 - rect.top - rect.height / 2 + shift) * unit,
        radius: rect.width * .425 * unit
      };
    }
    root.classList.add("shared-worlds");
    card.classList.toggle("in-flight", p > .12);
    projects.classList.toggle("arriving", p < .94);
    const hero = card.parentElement;
    hero.style.setProperty("--hero-copy", 1 - smooth(p, 0, .38));
    card.style.setProperty("--wire-fade", 1 - smooth(p, 0, .18));
    projects.style.setProperty("--work-fade", smooth(p, .69, .97));
    projects.style.setProperty("--labels", smooth(p, .82, 1));
    canvas.style.transform = `translate3d(0,${top - origin}px,0)`;
    if (!L.side) canvas.style.setProperty("--rim", 72 + 28 * t + "%");
    return lastPath = { t, earth: target(earth), pearl: target(pearl), progress: Number(gallery.dataset.progress) || 0 };
  }

  // Capture only on a portal click. A WebGL buffer is cleared after presentation.
  gallery.captureWorld = rect => {
    if (!root.classList.contains("shared-worlds")) return null;
    const bounds = canvas.getBoundingClientRect();
    const scale = canvas.width / bounds.width;
    const still = document.createElement("canvas");
    still.width = still.height = Math.round(rect.width * scale);
    renderer.render(scene, camera);
    still.getContext("2d").drawImage(canvas, (bounds.left - rect.left) * scale, (bounds.top - rect.top) * scale);
    return still;
  };

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    clock += dt;
    if (introStart < 0) introStart = now;
    const tIntro = (now - introStart) / 1000;
    if (!wired && (reduced || tIntro > 1.61)) {
      wired = true;
      card.classList.add("is-wired");
    }
    if (!introDone && (reduced || tIntro > INTRO_DONE_AT)) {
      introDone = true;
      card.classList.add("is-intro-done");
    }
    const path = alignWorlds();
    const t = path?.t || 0;
    const progress = path?.progress || 0;
    const idle = motion.matches ? 0 : 1;

    const follow = Math.min(dt * 3, 1);
    ptr.sx += (ptr.x - ptr.sx) * follow;
    ptr.sy += (ptr.y - ptr.sy) * follow;
    camera.position.set(ptr.sx * 0.35 * idle * (1 - t), ptr.sy * 0.2 * idle * (1 - t), CAM_Z);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    if (ptr.dirty && !drag) {
      hovered = ptr.onCanvas ? pick(ptr.cx, ptr.cy) : null;
      canvas.classList.toggle("is-hover", !!hovered);
      ptr.dirty = false;
    }
    setActive(drag ? drag.world : hovered || focused);

    const radius = mix(L.R, path?.earth.radius || 0, t);
    globeAnchor.scale.setScalar(radius);
    atmosMat.uniforms.uR.value = radius;
    atmosMat.uniforms.uRs.value = radius * 1.14;
    globeAnchor.position.set(
      (path?.earth.x || 0) * t,
      mix(L.gy, path?.earth.y || 0, t),
      L.gz * (1 - t)
    );
    globeTilt.rotation.set(-.38 + progress * .4, progress * 3.9, -.16);
    globeAnchor.updateMatrixWorld();
    atmosMat.uniforms.uCenter.value.setFromMatrixPosition(globeAnchor.matrixWorld);

    if (!drag || drag.world !== "terra") {
      globeSpin.rotation.y += (0.03 * idle + globeVel) * dt;
      globeVel *= Math.pow(0.06, dt);
    }
    for (const k of ["terra", "lumen"]) glowT[k] += ((active === k ? 1 : 0) - glowT[k]) * Math.min(dt * 5, 1);
    globeMat.uniforms.uGlow.value = (1 + glowT.terra * 0.7);
    globeMat.uniforms.uReveal.value = 1;
    atmosMat.uniforms.uGlow.value = (1 + glowT.terra * 0.8);

    const bob = motion.matches ? 0 : Math.sin(clock * 0.9) * L.mr * 0.08;
    marbleAnchor.position.set(mix(L.mx, path?.pearl.x || 0, t), mix(L.my + bob, path?.pearl.y || 0, t), 0);
    spring(pop, active === "lumen" ? 1.07 : 1, dt);
    marbleScale = pop.x;
    marbleAnchor.scale.setScalar(Math.max(mix(L.mr * marbleScale, path?.pearl.radius || 0, t), .001));
    halo.material.opacity = 1 - t;
    marbleMat.uniforms.uForm.value = 1;
    spring(tilt.x, -ptr.sy * 0.35 * idle, dt, 60, 10);
    spring(tilt.y, ptr.sx * 0.45 * idle, dt, 60, 10);
    marbleTilt.rotation.set(tilt.x.x * (1 - t) - progress * .55, tilt.y.x * (1 - t) + progress * 4.4, 0);
    if (!drag || drag.world !== "lumen") {
      marble.rotation.y += (0.16 * idle + glowT.lumen * 0.4 * idle + marbleVel.x) * dt;
      marble.rotation.x += marbleVel.y * dt;
      marbleVel.multiplyScalar(Math.pow(0.06, dt));
    }
    marbleMat.uniforms.uHover.value = glowT.lumen;
    marbleAnchor.updateMatrixWorld();
    marble.worldToLocal(marbleMat.uniforms.uCamObj.value.copy(camera.position));

    if (!motion.matches) time.value = clock;

    adaptQuality(dt);
    renderer.render(scene, camera);
    if (!placed) {
      canvas.classList.add("is-ready");
      card.dispatchEvent(new Event("worlds:visible"));
    }
    if (t < .1 || !placed) updateOverlay();

    const moving = !motion.matches && !root.classList.contains("project-open") || drag || Math.abs(globeVel) > 0.002 || marbleVel.lengthSq() > 1e-5
      || Math.abs(pop.v) > 1e-3 || Math.abs(tilt.x.v) + Math.abs(tilt.y.v) > 1e-3
      || Math.abs(glowT.terra - (active === "terra" ? 1 : 0)) > 0.01
      || Math.abs(glowT.lumen - (active === "lumen" ? 1 : 0)) > 0.01;
    if (moving) wake();
  }

  canvas.addEventListener("webglcontextlost", () => {
    lastPath = null;
    root.classList.remove("shared-worlds");
    contextLost = true;
    card.classList.add("no-webgl");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    card.classList.remove("no-webgl");
    wake();
  });

  gallery.addEventListener("close", invalidatePath, true);
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    inView = visible.size > 0;
    if (inView) wake();
  }, { rootMargin: "150px" });
  observer.observe(card.parentElement);
  observer.observe(projects);
  motion.addEventListener("change", () => {
    lastPath = null;
    root.classList.remove("shared-worlds");
    canvas.style.transform = "";
    wake();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  const ro = new ResizeObserver(layout);
  ro.observe(card);
  if (launch) for (const el of launch.children) ro.observe(el);
  document.fonts?.ready.then(layout);
  layout();

  // Warm the textures and shaders before rendering the first hero frame.
  try {
    renderer.initTexture(night);
    renderer.initTexture(water);
    await renderer.compileAsync(scene, camera);
    // Exercise both fragment shaders on real geometry before the reveal.
    // A corner scissor can miss the meshes and defer work until the fade.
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
    card.classList.add("is-loaded");
    if (reduced) card.classList.add("is-wired", "is-intro-done");
    wake();
  });
}

// Keep the launch gate independent of the intro's rendering method.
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
