/* Orbital Black. The movie contains only the metal and its orbit.
   The live hero runs under the last part of the intro, on its original clock. */
(() => {
  const root = document.documentElement;
  const overlay = document.getElementById("siteIntro");
  const film = overlay.querySelector("video");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  let deadline;

  function launch() {
    if (!root.classList.contains("site-intro-pending")) return;
    root.classList.remove("site-intro-pending");
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  }

  function finish() {
    if (signal.aborted) return;
    controller.abort();
    clearTimeout(deadline);
    launch();
    root.classList.remove("orbital-playing", "orbital-covered");
    film.pause();
    overlay.remove();
  }

  if (motion.matches || !overlay.animate || !root.classList.contains("site-intro-pending")) {
    finish();
    return;
  }

  const ease = t => {
    t = Math.max(0, Math.min(t, 1));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  // Match Horizon's projection in layout coordinates, ignoring launch transforms.
  function topOf(el) {
    let y = 0;
    for (; el; el = el.offsetParent) y += el.offsetTop;
    return y;
  }

  function targets() {
    const stage = document.getElementById("heroStage");
    const rect = stage.getBoundingClientRect();
    const actions = document.querySelector("#heroLaunch .hero__actions");
    const bottom = topOf(actions) + actions.offsetHeight - topOf(stage);
    const horizon = matchMedia("(min-width: 1025px)").matches
      ? Math.max(rect.height * .35, Math.min(bottom + 56, rect.height * .62))
      : rect.height * .65;
    return [
      [rect.left + rect.width / 2, rect.top + horizon],
      [rect.left + rect.width * .9, rect.top + rect.height * .25]
    ];
  }

  function start() {
    if (signal.aborted) return;
    const width = overlay.clientWidth;
    const height = overlay.clientHeight;
    const name = document.getElementById("heroName");
    const wrap = name.parentElement.getBoundingClientRect();
    const title = name.cloneNode(true);
    title.removeAttribute("id");
    title.className = "orbital-name";
    title.removeAttribute("style");
    const layer = overlay.querySelector(".orbital-layer");
    layer.append(title);
    const letters = [...title.querySelectorAll(".char")];
    if (!letters.length) return finish();

    const box = title.getBoundingClientRect();
    const first = letters[0].getBoundingClientRect();
    const em = parseFloat(getComputedStyle(title).fontSize);
    const left = name.getBoundingClientRect().left;
    const center = (width - box.width) / 2;
    const rest = box.width - first.width;
    const top = (height - first.height) / 2;
    const size = Math.min(height, width * 1.02, 1080);
    const destinations = targets();
    const lights = overlay.querySelectorAll(".orbital-light");
    const raster = Math.min(size, film.videoHeight || 576);
    film.style.height = raster + "px";
    film.style.width = raster * 16 / 9 + "px";

    // Build compositor keyframes once. No layout reads or canvas copies during playback.
    const animations = [];
    function animate(el, frames, delay, duration) {
      const animation = el.animate(frames, { duration, delay, fill: "both" });
      animation.pause();
      animations.push(animation);
      return animation;
    }
    const samples = (duration, fn) => Array.from({ length: Math.ceil(duration / 16) + 1 },
      (_, i) => fn(i / Math.ceil(duration / 16) * duration));
    const move = (x, y, scale = 1) => `translate3d(${x}px,${y}px,0) scale(${scale})`;

    function position(ms) {
      // The Blender camera pulls back for 800 ms before the name sweep.
      const t = Math.min(ms * .0025, .8 + ms * .0015);
      const right = ease((t - 2.51) / .84);
      const sweep = ease((t - 3.35) / .86);
      const land = ease((t - 4.3) / 1.09);
      const morph = ease(t - 3.84);
      const tx = mix(center, left, land);
      const ty = mix(top, wrap.top, land);
      const x = mix(width / 2, tx + first.width / 2 + rest * (1 - sweep)
        + em * (.065 * morph - .04), right);
      const y = ty + first.height / 2 + em * .025 * morph;
      const side = mix(size, em * (1.17 - .07 * morph), right);
      return { x, y, tx, ty, side, t };
    }

    animate(film, samples(2800, ms => {
      const { x, y, side, t } = position(ms);
      return { transform: move(x - raster * 8 / 9, y - raster / 2, side / raster),
        opacity: 1 - ease((t - 4.74) / .24) };
    }), 0, 2800);
    const bounds = letters.map(letter => letter.getBoundingClientRect());
    animate(title, samples(3100, ms => {
      const { tx, ty } = position(ms);
      return { transform: move(tx, ty) };
    }), 0, 3100);
    letters.forEach((letter, i) => {
      const r = bounds[i];
      const progress = Math.max(0, Math.min(1, (box.right - r.right) / rest));
      // Invert smoothstep for a letter-by-letter wipe following the metal.
      const at = .5 - Math.sin(Math.asin(1 - 2 * progress) / 3);
      animate(letter, [{ opacity: 0 }, { opacity: 1 }], i ? 1730 + 544 * at : 2610, i ? 112 : 145);
    });

    lights.forEach((el, i) => {
      const [endX, endY] = destinations[i];
      animate(el, samples(2550, ms => {
        const { x, y, side, t } = position(500 + ms);
        const a = Math.min(t, 3.27) * 2.63 + i * Math.PI + 5.36 * ease((t - 3.27) / 1.6);
        const angle = .38 + .18 * Math.sin(t * 2.25);
        const u = .443 * side * Math.cos(a);
        const v = .098 * side * Math.sin(a);
        const p = ease((t - 4.12) / 1.27);
        const arc = 4 * p * (1 - p);
        const px = mix(x + u * Math.cos(angle) + v * Math.sin(angle), endX, p);
        const py = mix(y - u * Math.sin(angle) + v * Math.cos(angle), endY, p);
        return { transform: move(px + arc * width * (i ? .085 : -.09),
          py + arc * height * (i ? -.21 : .2), .65 + .58 * p), opacity: ease((t - 1.55) / .45) };
      }), 500, 2550);
      animate(el, [{ opacity: 1 }, { opacity: 0 }], 3050, 690).effect.updateTiming({ fill: "forwards" });
      const wave = el.firstElementChild;
      animate(wave, [
        { opacity: 0, transform: "scale(.02)" },
        { opacity: .55, offset: .22, transform: "scale(.37)" },
        { opacity: 0, transform: "scale(1)" }
      ], 3030, 700);
    });

    animate(layer.querySelector(".orbital-dawn"), [{ opacity: 1 }, { opacity: 0 }], 600, 1830);
    animate(layer, [{ opacity: 1 }, { opacity: 0 }], 3010, 610);
    // Start the existing nav, spring lettering and worlds under cover.
    const handoff = setTimeout(launch, 1650);
    const uncover = setTimeout(() => root.classList.remove("orbital-covered"), 2770);
    signal.addEventListener("abort", () => {
      clearTimeout(handoff);
      clearTimeout(uncover);
    });
    const end = animate(overlay, [{ opacity: 1 }, { opacity: 0 }], 3670, 90);
    end.onfinish = finish;
    window.addEventListener("resize", () => {
      if (innerWidth !== width || Math.abs(innerHeight - height) > 100) finish();
    }, { signal });
    root.classList.add("orbital-playing", "orbital-covered");
    clearTimeout(deadline);
    deadline = setTimeout(finish, 4400);
    const epoch = performance.now() - film.currentTime * 1000;
    for (const animation of animations) animation.startTime = epoch;
  }

  motion.addEventListener("change", finish, { signal });
  film.addEventListener("error", finish, { signal });
  deadline = setTimeout(finish, 2800);
  film.muted = true;
  film.src = film.dataset.src;

  // Keep shader compilation out of the pullback on a cold load, without
  // waiting indefinitely for external textures on a slow connection.
  document.addEventListener("DOMContentLoaded", async () => {
    if (window.__heroScenePending && !window.__heroSceneReady) {
      await new Promise(resolve => {
        window.addEventListener("hero-scene:ready", resolve, { once: true, signal });
        setTimeout(resolve, 700);
      });
    }
    if (!signal.aborted) film.play().then(start).catch(finish);
  }, { once: true, signal });
})();
