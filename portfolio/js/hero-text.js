/* Horizon hero · per-letter spring physics on the name. Click the name to drop the letters onto the horizon. */
const hero = document.getElementById("home");
const stage = document.getElementById("heroStage");
const launch = document.getElementById("heroLaunch");
const name = document.getElementById("heroName");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const GRAVITY = 2600;
const RETURN_AFTER = 2.3;
// Lets the name-wrap reveal (motion.css) finish before letters are allowed outside its clip.
const FREE_AFTER_MS = 1400;

function split() {
  const tail = name.querySelector(".hero__tail") || name;
  const text = tail.textContent.trim();
  tail.textContent = "";
  const chars = Array.from(name.querySelectorAll(".hero__initial"));
  text.split(" ").forEach((word, wi, words) => {
    const w = document.createElement("span");
    w.className = "word";
    w.setAttribute("aria-hidden", "true");
    for (const ch of word) {
      const c = document.createElement("span");
      c.className = "char";
      c.textContent = ch;
      w.append(c);
      chars.push(c);
    }
    tail.append(w);
    if (wi < words.length - 1) tail.append(" ");
  });
  return chars.map((el, i) => ({
    el, i, hx: 0, hy: 0, w: 0, h: 0,
    x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0,
    mode: "spring", fallT: 0, grounded: false, glow: 0, tf: "", ts: "",
  }));
}

if (hero && name && !reduced) {
  const wrap = name.closest(".hero__name-wrap");
  const letters = split();
  let dirty = true;
  let raf = 0;
  let last = 0;
  let inView = true;
  let free = false;
  const ptr = { x: -1e5, y: -1e5, vx: 0, vy: 0, t: 0 };

  function measure() {
    for (const l of letters) {
      const r = l.el.getBoundingClientRect();
      l.hx = r.left + r.width / 2 - l.x;
      l.hy = r.top + r.height / 2 - l.y;
      l.w = r.width;
      l.h = r.height;
    }
    dirty = false;
  }

  function floorAt(clientX, homeY) {
    const bottom = hero.getBoundingClientRect().bottom - 24;
    if (typeof stage?.limbAt !== "function") return bottom;
    const limb = stage.limbAt(clientX);
    return limb > homeY && limb < bottom ? limb : bottom;
  }

  function wake() {
    if (raf || !free) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  }

  function step(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    if (dirty) measure();

    const size = letters[0].h || 60;
    const R = size * 1.7;
    const hr = letters.some((l) => l.mode === "fall") ? hero.getBoundingClientRect() : null;
    let active = false;

    for (const l of letters) {
      const cx = l.hx + l.x;
      const cy = l.hy + l.y;

      if (l.mode === "fall") {
        l.fallT += dt;
        l.vy += GRAVITY * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.rot += l.spin * dt;

        const floor = floorAt(cx, l.hy);
        const bottom = l.hy + l.y + l.h * 0.42;
        if (bottom > floor) {
          l.y -= bottom - floor;
          const slope = Math.atan2(floorAt(cx + 12, l.hy) - floorAt(cx - 12, l.hy), 24) * 180 / Math.PI;
          if (Math.abs(l.vy) > 90) {
            l.vy = -l.vy * 0.42;
            l.vx *= 0.82;
            l.spin *= 0.55;
          } else {
            l.vy = 0;
            if (!l.grounded) l.rot = ((l.rot + 180) % 360 + 360) % 360 - 180;
            l.grounded = true;
          }
          if (l.grounded) {
            l.vx += slope * 14 * dt;
            l.vx *= Math.pow(0.12, dt);
            l.spin = 0;
            l.rot += (slope - l.rot) * Math.min(dt * 10, 1);
          }
        }
        const left = hr.left + l.w / 2 - l.hx;
        const right = hr.right - l.w / 2 - l.hx;
        if (l.x < left) { l.x = left; l.vx = Math.abs(l.vx) * 0.5; }
        if (l.x > right) { l.x = right; l.vx = -Math.abs(l.vx) * 0.5; }

        if (l.fallT > RETURN_AFTER + l.i * 0.045) {
          l.mode = "spring";
          l.grounded = false;
          l.vy -= 900;
        }
        l.glow += (0.35 - l.glow) * Math.min(dt * 6, 1);
        active = true;
      } else {
        let ax = -170 * l.x - 13 * l.vx;
        let ay = -170 * l.y - 13 * l.vy;
        const dx = cx - ptr.x;
        const dy = cy - ptr.y;
        const d = Math.hypot(dx, dy) || 1;
        let near = 0;
        if (d < R) {
          near = 1 - d / R;
          const f = near * near * 16000;
          ax += (dx / d) * f + ptr.vx * near * 7;
          ay += (dy / d) * f + ptr.vy * near * 7;
        }
        l.vx += ax * dt;
        l.vy += ay * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        const targetRot = Math.max(-28, Math.min(28, l.x * 0.35 + l.vx * 0.02));
        l.rot += (targetRot - l.rot) * Math.min(dt * 12, 1);
        l.glow += (near - l.glow) * Math.min(dt * 8, 1);
        if (Math.abs(l.x) + Math.abs(l.y) > 0.05 || Math.abs(l.vx) + Math.abs(l.vy) > 0.5 || l.glow > 0.01) active = true;
      }

      const speed = Math.hypot(l.vx, l.vy);
      const fringe = Math.min(speed * 0.0045, 4).toFixed(2);
      const g = l.glow;
      const transform =
        `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) rotate(${l.rot.toFixed(1)}deg) scale(${(1 + g * 0.08).toFixed(3)})`;
      const shadow = speed < 1 && g < 0.005 ? "" :
        `${-fringe}px 0 rgba(52, 224, 200, ${Math.min(speed * 0.0012, 0.75).toFixed(2)}), ` +
        `${fringe}px 0 rgba(255, 170, 110, ${Math.min(speed * 0.0012, 0.7).toFixed(2)}), ` +
        `0 0 ${(g * 30).toFixed(1)}px rgba(var(--accent-rgb), ${(g * 0.5).toFixed(2)})`;
      if (transform !== l.tf) l.el.style.transform = l.tf = transform;
      if (shadow !== l.ts) l.el.style.textShadow = l.ts = shadow;
    }

    ptr.vx *= Math.pow(0.02, dt);
    ptr.vy *= Math.pow(0.02, dt);
    if (active) wake();
  }

  function release() {
    setTimeout(() => {
      free = true;
      wrap?.classList.add("is-free");
      dirty = true;
    }, FREE_AFTER_MS);
  }
  if (!launch || launch.classList.contains("is-playing")) release();
  else {
    const mo = new MutationObserver(() => {
      if (!launch.classList.contains("is-playing")) return;
      mo.disconnect();
      release();
    });
    mo.observe(launch, { attributes: true, attributeFilter: ["class"] });
  }

  addEventListener("pointermove", (e) => {
    const now = performance.now();
    const pdt = Math.max((now - ptr.t) / 1000, 1 / 240);
    if (ptr.x > -1e4 && pdt < 0.1) {
      ptr.vx = ptr.vx * 0.5 + ((e.clientX - ptr.x) / pdt) * 0.5;
      ptr.vy = ptr.vy * 0.5 + ((e.clientY - ptr.y) / pdt) * 0.5;
    }
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.t = now;
    if (inView) wake();
  }, { passive: true });
  document.addEventListener("pointerleave", () => { ptr.x = ptr.y = -1e5; wake(); });
  addEventListener("resize", () => { dirty = true; wake(); }, { passive: true });
  addEventListener("scroll", () => { dirty = true; }, { passive: true });
  document.fonts?.ready.then(() => { dirty = true; });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) ptr.x = ptr.y = -1e5;
  }).observe(hero);

  name.addEventListener("click", () => {
    if (!free || letters.some((l) => l.mode === "fall")) return;
    dirty = true;
    for (const l of letters) {
      l.mode = "fall";
      l.fallT = 0;
      l.grounded = false;
      l.vx = (Math.random() - 0.5) * 520;
      l.vy = -420 - Math.random() * 480;
      l.spin = (Math.random() - 0.5) * 900;
    }
    wake();
  });
}
