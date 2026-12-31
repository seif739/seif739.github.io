import * as THREE from "three";
import { createWorlds } from "./worlds.js?v=1";

// One WebGL context renders both views. The two presentation canvases retain
// their last frame when idle and supply the exact starting pose for the portal.
export async function mountGalleryWorlds(gallery) {
  const slots = [...gallery.querySelectorAll(".planet-surface")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const loader = new THREE.TextureLoader();
  const [night, water] = await Promise.all(["night", "water"].map(name =>
    loader.loadAsync(`assets/hero/earth-${name}.png?v=20261003horizon1`)));
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(11.2, 1, .1, 30);
  camera.position.z = 12;
  const time = { value: 2 };
  const sun = new THREE.Vector3(-.53, .65, -.48).normalize();
  const { globeAnchor, globeTilt, globeSpin, globeMat, marbleAnchor, marble, marbleMat } =
    createWorlds(THREE, scene, { night, water, sun, time, reduced: true });
  globeMat.uniforms.uGlow.value = 1.6;
  marbleMat.uniforms.uHover.value = .5;

  const views = slots.map(slot => {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    slot.append(canvas);
    return canvas.getContext("2d");
  });
  let visible = false, frame = 0, previous = 0, idle = 0, lastProgress = 0;
  const active = () => visible && !document.hidden && !motion.matches && !gallery.querySelector("dialog[open]");
  function draw(now) {
    frame = 0;
    if (!active()) return;
    const progress = Number(gallery.dataset.progress || 0);
    if (progress === lastProgress && previous && now - previous < 31) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const dt = previous ? Math.min(.06, (now - previous) / 1000) : 0;
    previous = now;
    idle += dt;
    time.value += dt;
    const lean = THREE.MathUtils.clamp((progress - lastProgress) * 3, -.12, .12);
    lastProgress = progress;
    globeSpin.rotation.y = -1.08 + progress * 3.9 + idle * .065;
    globeTilt.rotation.set(-.38 + .4 * progress, 0, -.16 + lean);
    marble.rotation.set(.5 - progress * .55, .8 + (progress - 1) * 4.4 + idle * .15, lean);
    marble.worldToLocal(marbleMat.uniforms.uCamObj.value.copy(camera.position));

    views.forEach((ctx, i) => {
      globeAnchor.visible = i === 0;
      marbleAnchor.visible = i === 1;
      renderer.render(scene, camera);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.drawImage(renderer.domElement, 0, 0);
    });
    gallery.classList.add("has-worlds");
    frame = requestAnimationFrame(draw);
  }
  function sync() {
    if (!active()) {
      cancelAnimationFrame(frame);
      frame = previous = 0;
      if (motion.matches) gallery.classList.remove("has-worlds");
    } else if (!frame) frame = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(() => {
    const side = Math.min(1024, Math.ceil(slots[0].clientWidth * Math.min(devicePixelRatio, 1.5)));
    if (side < 1 || side === renderer.domElement.width) return;
    renderer.setSize(side, side, false);
    views.forEach(({canvas}) => { canvas.width = canvas.height = side; });
    sync();
  });
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const modal = new MutationObserver(sync);
  modal.observe(gallery, { subtree: true, attributes: true, attributeFilter: ["open"] });
  resize.observe(slots[0]);
  viewport.observe(gallery);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  function dispose() {
    cancelAnimationFrame(frame);
    viewport.disconnect();
    resize.disconnect();
    modal.disconnect();
    document.removeEventListener("visibilitychange", sync);
    motion.removeEventListener("change", sync);
    gallery.classList.remove("has-worlds");
    views.forEach(({ canvas }) => canvas.remove());
    scene.traverse(obj => {
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
    night.dispose();
    water.dispose();
    renderer.dispose();
  }
  renderer.domElement.addEventListener("webglcontextlost", dispose, { once: true });
  window.addEventListener("pagehide", e => {
    if (!e.persisted) dispose();
  });
}
