// Soft color fields inspired by Le Thanh's Dynamic Wave Canvas Background.
// The browser interpolates this small texture across the viewport.
(() => {
  const canvas = document.querySelector(".ambient-wave");
  const ctx = canvas?.getContext("2d", { alpha: false });
  if (!ctx) return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const { width, height } = canvas;
  const frame = ctx.createImageData(width, height);
  const { sin, cos, exp } = Math;
  const glow = (x, y) => exp(-x * x - y * y);

  // Rasterize the stars only when the viewport changes. Cap the backing store
  // so high-density screens never need a full-resolution sky texture.
  const sky = document.querySelector(".ambient-stars");
  const stars = sky?.getContext("2d");
  const twinkles = document.querySelector(".ambient-twinkles");
  if (stars && twinkles) {
    const observer = new ResizeObserver(([{ contentRect: { width: w, height: h } }]) => {
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h));
      sky.width = Math.round(w * scale);
      sky.height = Math.round(h * scale);
      stars.scale(scale, scale);
      let seed = 739;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      // Animate only a small, fixed budget of points. The rest stay baked into the canvas.
      const count = Math.min(2400, Math.round(w * h / 1450));
      const lights = document.createDocumentFragment();
      for (let i = 0; i < Math.min(28, Math.ceil(count / 28)); i++) {
        const star = document.createElement("span");
        star.style.left = random() * 100 + "%";
        star.style.top = random() * 100 + "%";
        star.style.setProperty("--period", 4 + random() * 5 + "s");
        star.style.setProperty("--delay", -random() * 9 + "s");
        lights.append(star);
      }
      twinkles.replaceChildren(lights);
      seed = 1739;
      for (let i = 0; i < count; i++) {
        const x = random() * w, y = random() * h;
        const bright = i % 23 === 0;
        stars.fillStyle = i % 7 ? "#cbe4ff" : "#ffebd2";
        stars.globalAlpha = bright ? .88 : .36 + random() * .4;
        stars.beginPath();
        stars.arc(x, y, bright ? 1.05 : .5 + random() * .36, 0, Math.PI * 2);
        stars.fill();
        if (bright) {
          stars.globalAlpha = .09;
          stars.beginPath();
          stars.arc(x, y, 2.6, 0, Math.PI * 2);
          stars.fill();
        }
      }
    });
    observer.observe(sky);
  }

  function paint(t) {
    let offset = 0;
    for (let row = 0; row < height; row++) {
      const y = row / height;
      const drift = .1 * sin(t + 4 * y) + .045 * sin(2 * t - 6 * y);
      for (let col = 0; col < width; col++) {
        const x = col / width + drift;
        const v = y + .085 * sin(x * 6 - t) - .05 * cos(t * 1.4 + 3 * x);
        const arc = x + .65 * v + .55 * v * v;
        const plum = glow((arc - .36) / .19, v / .46);
        const cyan = glow((arc - .5) / .072, v / .4);
        const slate = .42 * glow((x - .23 + .18 * v) / .26, (v - .62) / .53);
        const rim = x - .45 - .17 * sin(3.8 * v + t);
        const teal = glow(rim / .12, (v - 1) / .29);
        const iris = glow((rim - .105) / .1, (v - 1) / .25);
        const ember = .48 * (glow((x - .74) / .32, (v - 1) / .37)
          + .68 * glow(x / .47, v / .4) + .5 * glow((x - 1) / .21, (v - .2) / .28));

        frame.data[offset++] = 1 + 37 * plum + 6 * cyan + 21 * slate + 6 * teal + 30 * iris + 34 * ember;
        frame.data[offset++] = 1 + 35 * plum + 33 * cyan + 26 * slate + 43 * teal + 20 * iris + 5 * ember;
        frame.data[offset++] = 3 + 54 * plum + 44 * cyan + 40 * slate + 45 * teal + 53 * iris + 4 * ember;
        frame.data[offset++] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
  }

  let timer;
  let phase = 0;
  function tick() {
    paint(phase);
    if (motion.matches) return;
    phase += .012;
    timer = setTimeout(tick, 50);
  }

  function sync() {
    clearTimeout(timer);
    timer = 0;
    if (!document.hidden) tick();
  }
  motion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
})();
