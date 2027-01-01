/* The signature is the hero heading itself, including its interactive first letter. */
(function () {
  const root = document.documentElement;
  const stage = document.getElementById("heroStage");
  const name = document.getElementById("heroName");
  const overlay = document.getElementById("siteIntro");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  // Use layout coordinates so scrolling and the launch transforms don't move the targets.
  function pageTop(element) {
    let top = 0;
    for (; element; element = element.offsetParent) top += element.offsetTop;
    return top;
  }

  stage.worldTargets = () => {
    const { width, height } = stage.getBoundingClientRect();
    const actions = document.querySelector("#heroLaunch .hero__actions");
    let horizon = height * .65;
    if (actions && matchMedia("(min-width: 1025px)").matches) {
      const bottom = pageTop(actions) + actions.offsetHeight - pageTop(stage);
      horizon = Math.max(height * .35, Math.min(bottom + 56, height * .62));
    }
    return { horizon, pearlX: width * .9, pearlY: height * .25 };
  };

  const text = name.textContent.trim();
  const initial = document.createElement("span");
  initial.className = "hero__initial char";
  initial.textContent = text[0];
  const tail = document.createElement("span");
  tail.className = "hero__tail";
  tail.textContent = text.slice(1);
  name.setAttribute("aria-label", text);
  name.replaceChildren(initial, tail);

  const film = overlay.querySelector("video");
  const controller = new AbortController();
  const { signal } = controller;
  const animations = [];
  let deadline;

  function launch() {
    if (!root.classList.contains("site-intro-pending")) return;
    root.classList.remove("site-intro-pending", "orbital-playing");
    animations.forEach(animation => animation.cancel());
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  }

  function finish() {
    if (signal.aborted) return;
    controller.abort();
    clearTimeout(deadline);
    launch();
    overlay.remove();
  }

  if (motion.matches || !overlay.animate || !root.classList.contains("site-intro-pending")) {
    finish();
    return;
  }

  // The light cores stay at their destinations until Horizon submits its first
  // frame. Keep both wave fronts independent of the fading cores.
  function land() {
    if (signal.aborted) return;
    clearTimeout(deadline);
    film.remove();
    const lights = overlay.querySelectorAll(".orbital-light");
    for (const light of lights) {
      light.style.transform = getComputedStyle(light).transform;
    }
    overlay.classList.add("is-landing");
    function impact() {
      clearTimeout(deadline);
      stage.removeEventListener("worlds:visible", impact);
      overlay.classList.add("is-rippling");
      deadline = setTimeout(finish, 1550);
    }
    stage.addEventListener("worlds:visible", impact, { once: true, signal });
    deadline = setTimeout(impact, 1000);
    launch();
    if (stage.classList.contains("no-webgl")) impact();
  }

  const ease = t => {
    t = Math.max(0, Math.min(t, 1));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  function start() {
    if (signal.aborted) return;
    const width = overlay.clientWidth;
    const height = overlay.clientHeight;
    const box = name.getBoundingClientRect();
    const first = initial.getBoundingClientRect();
    const em = parseFloat(getComputedStyle(name).fontSize);
    const center = (width - box.width) / 2;
    const rest = box.width - first.width;
    const top = (height - first.height) / 2;
    const size = Math.min(height, width * 1.02, 1080);
    const rect = stage.getBoundingClientRect();
    const { horizon, pearlX, pearlY } = stage.worldTargets();
    const destinations = [
      [rect.left + rect.width / 2, rect.top + horizon],
      [rect.left + pearlX, rect.top + pearlY]
    ];
    const lights = overlay.querySelectorAll(".orbital-light");
    const raster = Math.min(size, film.videoHeight || 576);
    film.style.height = raster + "px";
    film.style.width = raster * 16 / 9 + "px";

    // Build compositor keyframes once. No layout reads or canvas copies during playback.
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
      const tx = mix(center, box.left, land);
      const ty = mix(top, first.top, land);
      const x = mix(width / 2, tx + first.width / 2 + rest * (1 - sweep)
        + em * (.065 * morph - .04), right);
      const y = ty + first.height / 2 + em * .025 * morph;
      const side = mix(size, em * (1.17 - .07 * morph), right);
      return { x, y, tx, ty, side, t, sweep };
    }

    animate(film, samples(2800, ms => {
      const { x, y, side, t } = position(ms);
      return { transform: move(x - raster * 8 / 9, y - raster / 2, side / raster),
        opacity: 1 - ease((t - 4.74) / .24) };
    }), 0, 2800);

    // Wipe the real heading behind the returning S, then let the same
    // letters settle into their interactive positions.
    const landing = animate(name, samples(3070, ms => {
      const { tx, ty } = position(ms);
      return { transform: move(tx - box.left, ty - first.top) };
    }), 0, 3070);
    animate(tail, samples(650, ms => {
      const { sweep } = position(1700 + ms);
      return { clipPath: `inset(-40% -12% -40% ${112 - 120 * sweep}%)` };
    }), 1700, 650);
    animate(initial, [{ opacity: 0 }, { opacity: 1 }], 2620, 145);
    const chars = tail.querySelectorAll(".char");
    chars.forEach((char, i) => {
      animate(char, [
        { transform: "translateY(.075em)", opacity: .55 },
        { transform: "translateY(0)", opacity: 1 }
      ], 1750 + (chars.length - i - 1) * 48, 225);
      animate(char, [
        { textShadow: "0 0 0 transparent" },
        { textShadow: "0 0 .16em #abdfff" },
        { textShadow: "0 0 0 transparent" }
      ], 2220 + i * 36, 340);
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
    });

    landing.onfinish = land;
    root.classList.add("orbital-playing");
    clearTimeout(deadline);
    deadline = setTimeout(finish, 4200);
    window.addEventListener("resize", () => {
      if (innerWidth !== width || Math.abs(innerHeight - height) > 100) finish();
    }, { signal });
    const epoch = performance.now() - film.currentTime * 1000;
    for (const animation of animations) animation.startTime = epoch;
  }

  motion.addEventListener("change", finish, { signal });
  film.addEventListener("error", finish, { signal });
  deadline = setTimeout(finish, 3200);
  film.muted = true;
  film.src = film.dataset.src;
  document.addEventListener("DOMContentLoaded", async () => {
    // Give shader compilation a short head start on cold loads.
    if (stage.preparingWorlds) {
      await Promise.race([stage.preparingWorlds, new Promise(resolve => setTimeout(resolve, 350))]);
    }
    if (!signal.aborted) film.play().then(start).catch(finish);
  }, { once: true, signal });
})();
