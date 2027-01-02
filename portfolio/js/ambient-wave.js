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

  // Keep the sky texture bounded even on high-density screens.
  const sky = document.querySelector(".ambient-stars");
  const stars = sky?.getContext("2d");
  const twinkles = document.querySelector(".ambient-twinkles");
  if (stars && twinkles) {
    const tileSize = 96;
    const reach = 112;
    const moving = new Set();
    const dirty = new Set();
    let tiles, columns, rows, pointer, pending = 0, lastTime = 0;

    function draw(point) {
      const x = point.x + point.dx, y = point.y + point.dy;
      stars.fillStyle = point.color;
      stars.globalAlpha = point.alpha;
      stars.beginPath();
      stars.arc(x, y, point.radius, 0, Math.PI * 2);
      stars.fill();
      if (point.radius > 1) {
        stars.globalAlpha = .055;
        stars.beginPath();
        stars.arc(x, y, 2.6, 0, Math.PI * 2);
        stars.fill();
      }
    }

    function nearby(x, y, radius, visit) {
      const right = Math.min(columns - 1, Math.floor((x + radius) / tileSize));
      const bottom = Math.min(rows - 1, Math.floor((y + radius) / tileSize));
      for (let j = Math.max(0, Math.floor((y - radius) / tileSize)); j <= bottom; j++) {
        for (let i = Math.max(0, Math.floor((x - radius) / tileSize)); i <= right; i++) {
          visit(tiles[j * columns + i]);
        }
      }
    }

    const observer = new ResizeObserver(([{ contentRect: { width: w, height: h } }]) => {
      if (!w || !h) return;
      moving.clear();
      columns = Math.ceil(w / tileSize);
      rows = Math.ceil(h / tileSize);
      tiles = Array.from({ length: columns * rows }, (_, i) => ({
        x: i % columns * tileSize, y: Math.floor(i / columns) * tileSize, points: []
      }));
      const scale = Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h));
      sky.width = Math.round(w * scale);
      sky.height = Math.round(h * scale);
      stars.scale(sky.width / w, sky.height / h);
      let seed = 739;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      // Only these few stars have continuous twinkle animations.
      const count = Math.min(4200, Math.round(w * h / 820));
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
        const point = {
          x, y, dx: 0, dy: 0,
          color: i % 7 ? "#cbe4ff" : "#ffebd2",
          alpha: bright ? .66 : .24 + random() * .31,
          radius: bright ? 1.05 : .5 + random() * .36
        };
        // Include neighbors within the maximum displacement plus the star halo.
        nearby(x, y, 12, tile => tile.points.push(point));
        draw(point);
      }
      if (pointer) schedule();
    });
    observer.observe(sky);

    let retarget = false;
    function schedule(input = true) {
      if (input) retarget = true;
      if (!pending) pending = requestAnimationFrame(update);
    }

    function push(dx, dy) {
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance >= reach) return 0;
      return 9 * (1 - distance / reach) ** 2 / Math.max(distance, 8);
    }

    function update(time) {
      pending = 0;
      if (!tiles) return;
      const dt = Math.min(32, time - lastTime);
      lastTime = time;
      if (retarget) {
        retarget = false;
        const rect = sky.getBoundingClientRect();
        const x = pointer ? pointer.x - rect.left : 0;
        const y = pointer ? pointer.y - rect.top : 0;
        if (pointer) nearby(x, y, reach, tile => {
          for (const point of tile.points) moving.add(point);
        });
        for (const point of moving) {
          const dx = point.x - x, dy = point.y - y;
          const force = pointer ? push(dx, dy) : 0;
          point.tx = dx * force;
          point.ty = dy * force;
        }
        // Twinkles have their own scroll speed and use CSS to ease back.
        const layer = twinkles.getBoundingClientRect();
        for (const star of twinkles.children) {
          const dx = layer.left + parseFloat(star.style.left) * layer.width / 100 - (pointer?.x ?? 0);
          const dy = layer.top + parseFloat(star.style.top) * layer.height / 100 - (pointer?.y ?? 0);
          const force = pointer ? push(dx, dy) : 0;
          const transform = force ? `translate(${dx * force}px, ${dy * force}px)` : "";
          if (star.style.transform !== transform) star.style.transform = transform;
        }
      }

      let settling = false;
      for (const point of moving) {
        const { tx, ty } = point;
        const force = tx || ty;
        const ease = motion.matches ? 1 : 1 - exp(-dt / (force ? 85 : 155));
        const close = Math.abs(tx - point.dx) + Math.abs(ty - point.dy) < .035;
        if (!force && (close || motion.matches)) moving.delete(point);
        if (point.dx === tx && point.dy === ty) continue;
        point.dx = close ? tx : point.dx + (tx - point.dx) * ease;
        point.dy = close ? ty : point.dy + (ty - point.dy) * ease;
        if (!close && !motion.matches) settling = true;
        nearby(point.x, point.y, 12, tile => dirty.add(tile));
      }

      // Clip at device-pixel boundaries so adjacent tiles never leave seams.
      const { a, d } = stars.getTransform();
      for (const tile of dirty) {
        const left = Math.round(tile.x * a) / a, top = Math.round(tile.y * d) / d;
        const w = Math.round((tile.x + tileSize) * a) / a - left;
        const h = Math.round((tile.y + tileSize) * d) / d - top;
        stars.save();
        stars.beginPath();
        stars.rect(left, top, w, h);
        stars.clip();
        stars.clearRect(left, top, w, h);
        for (const point of tile.points) draw(point);
        stars.restore();
      }
      dirty.clear();
      if (settling) schedule(false);
    }

    function aim(event) {
      if (motion.matches || event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    }
    function release() {
      pointer = null;
      schedule();
    }
    window.addEventListener("pointermove", aim, { passive: true });
    window.addEventListener("scroll", () => { if (pointer) schedule(); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    window.addEventListener("blur", release);
    motion.addEventListener("change", release);
  }

  const light = .65;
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

        frame.data[offset++] = light * (37 * plum + 6 * cyan + 21 * slate + 6 * teal + 30 * iris + 34 * ember);
        frame.data[offset++] = light * (35 * plum + 33 * cyan + 26 * slate + 43 * teal + 20 * iris + 5 * ember);
        frame.data[offset++] = 1 + light * (54 * plum + 44 * cyan + 40 * slate + 45 * teal + 53 * iris + 4 * ember);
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
