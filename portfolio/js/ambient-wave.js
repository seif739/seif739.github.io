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
        const slate = glow((x - .23 + .18 * v) / .26, (v - .62) / .53);
        const rim = x - .45 - .17 * sin(3.8 * v + t);
        const teal = glow(rim / .12, (v - 1) / .29);
        const iris = glow((rim - .105) / .1, (v - 1) / .25);
        const ember = glow((x - .74) / .32, (v - 1) / .37)
          + .68 * glow(x / .47, v / .4) + .5 * glow((x - 1) / .21, (v - .2) / .28);

        frame.data[offset++] = 2 + 37 * plum + 6 * cyan + 21 * slate + 6 * teal + 30 * iris + 34 * ember;
        frame.data[offset++] = 2 + 35 * plum + 33 * cyan + 26 * slate + 43 * teal + 20 * iris + 5 * ember;
        frame.data[offset++] = 5 + 54 * plum + 44 * cyan + 40 * slate + 45 * teal + 53 * iris + 4 * ember;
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
    if (!document.hidden) tick();
  }
  motion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
})();
