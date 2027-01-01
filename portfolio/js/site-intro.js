/* Tidal · write the mark once, then move the real heading into its resting position. */
(() => {
  const root = document.documentElement;
  const stage = document.getElementById("heroStage");
  const overlay = document.getElementById("siteIntro");
  const canvas = overlay.querySelector("canvas");
  const wash = overlay.querySelector(".tidal-wash");
  const name = document.getElementById("heroName");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  name.setAttribute("aria-label", name.getAttribute("aria-label") || name.textContent.trim());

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

  const controller = new AbortController();
  const { signal } = controller;
  const animations = [];
  let frame, deadline, reveal;

  function finish() {
    if (signal.aborted) return;
    controller.abort();
    clearTimeout(deadline);
    clearTimeout(reveal);
    cancelAnimationFrame(frame);
    overlay.remove();
    animations.forEach(a => a.cancel());
    if (root.classList.contains("site-intro-pending")) {
      root.classList.remove("site-intro-pending");
      window.dispatchEvent(new Event("site-intro:done"));
    }
  }
  if (motion.matches || !root.classList.contains("site-intro-pending") || !name.animate) return finish();
  deadline = setTimeout(finish, 5600);
  motion.addEventListener("change", finish, { signal });
  window.addEventListener("keydown", e => { if (e.key === "Escape") finish(); }, { signal });
  window.addEventListener("pagehide", finish, { once: true, signal });

  // The three centerlines and pressure profiles use the original 160 × 100 drawing.
  // Precompute both sides of each stroke so intersections appear in pen order.
  function stroke(d, pressure, start, duration) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const length = path.getTotalLength();
    const count = Math.ceil(length * 1.5);
    const points = Array.from({length: count + 1}, (_, i) => path.getPointAtLength(i * length / count));
    const outline = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(count, i + 1)];
      const v = i / count * (pressure.length - 1);
      const k = Math.min(Math.floor(v), pressure.length - 2);
      const t = v - k;
      const width = pressure[k] + (pressure[k+1] - pressure[k]) * t*t*(3-2*t);
      const half = width * .5 / Math.hypot(b.x-a.x, b.y-a.y);
      const dx = (b.y-a.y) * half, dy = (a.x-b.x) * half;
      return [p.x+dx, p.y+dy, p.x-dx, p.y-dy];
    });
    return (ctx, ms) => {
      const t = Math.min(1, (ms-start) / duration);
      if (t <= 0) return;
      const end = Math.round(count * t*t*(3-2*t));
      ctx.beginPath();
      for (let i=0; i<=end; i++) ctx.lineTo(outline[i][0], outline[i][1]);
      for (let i=end; i>=0; i--) ctx.lineTo(outline[i][2], outline[i][3]);
      ctx.fill();
    };
  }

  function start() {
    if (signal.aborted) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return finish();
    const strokes = [
      stroke("M114 23C89 3 53 16 47 35C40 59 116 35 112 64C109 86 70 100 45 77", [.1,7,9,6,10,7,.1], 80, 915),
      stroke("M110 30C85 15 60 29 60 36C60 45 95 36 111 45", [0,5,5,0], 660, 440),
      stroke("M49 70C74 85 99 71 99 64C99 55 64 64 48 55", [0,5,5,0], 775, 440)
    ];
    const width = overlay.clientWidth, height = overlay.clientHeight;
    const large = Math.min(width*.68, height*.58, 475);
    const small = Math.min(width*.25, 164);
    const bounds = name.getBoundingClientRect();
    if (!bounds.width || !large) return finish();
    const label = Math.min(width*.58, 436, bounds.width);
    const dx = (width + small - bounds.width)/2 - bounds.left;
    const dy = height*.453 - bounds.height/2 - bounds.top;
    canvas.width = Math.ceil(large * Math.min(Math.max(devicePixelRatio || 1, 2), 3));
    canvas.height = Math.ceil(canvas.width * .625);
    canvas.style.width = large + "px";
    ctx.scale(canvas.width/160, canvas.height/100);

    const flow = "cubic-bezier(.58,0,.22,1)";
    function animate(el, keys, delay, duration, easing = flow) {
      const animation = el.animate(keys, { delay, duration, easing, fill: "both" });
      animations.push(animation);
      return animation;
    }
    const move = (x,y,s) => `translate3d(${x}px,${y}px,0) scale(${s})`;
    // Only the light wash fades. The ambient background keeps its phase throughout.
    animate(wash, [{opacity:1}, {opacity:0}], 360, 1020, "cubic-bezier(.52,0,.3,1)");
    animate(canvas, [{transform:"none"}, {transform:move(-label/2,0,small/large)}], 790, 945);
    animate(canvas, [{opacity:1}, {opacity:0}], 1920, 570);
    animate(name, [
      {opacity:0, clipPath:"inset(-30% 102% -30% -10%)"},
      {opacity:1, clipPath:"inset(-30% -10% -30% -10%)"}
    ], 1130, 790);
    const landing = animate(name, [
      {transform:move(dx,dy,label/bounds.width)}, {transform:"none"}
    ], 2070, 1110);
    animate(stage, [{opacity:0}, {opacity:1}], 2020, 1160);
    // A faint wash at each resting position bridges the dark sky and the live rims.
    const rect = stage.getBoundingClientRect();
    const { horizon, pearlX, pearlY } = stage.worldTargets();
    for (const [x, y, world] of [[rect.width/2, horizon, "terra"], [pearlX, pearlY, "lumen"]]) {
      const glow = document.createElement("div");
      glow.className = "tidal-glow tidal-glow--" + world;
      glow.style.left = rect.left + x + "px";
      glow.style.top = rect.top + y + "px";
      overlay.append(glow);
      animate(glow, [
        {opacity:0, transform:"scale(.15)"},
        {opacity:.36, transform:"scale(.78)", offset:.4},
        {opacity:0, transform:"scale(1.6)"}
      ], 2170, 890, "ease-in-out");
    }
    landing.onfinish = finish;

    // Render only the small mark, and stop drawing when the nib lifts.
    function draw() {
      const ms = landing.currentTime || 0;
      ctx.clearRect(0,0,160,100);
      // Sweep the ink change across the nib. A uniform crossfade would
      // briefly give the entire mark the same brightness as the background.
      const edge = (ms - 635) * .52;
      const ink = ctx.createLinearGradient(edge-21, 0, edge+21, 8);
      ink.addColorStop(0, "#d2eef5");
      ink.addColorStop(1, "#152f3d");
      ctx.fillStyle = ink;
      for (const paint of strokes) paint(ctx, ms);
      if (ms < 1215) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    // Render the worlds at their final sizes while the stage is still invisible.
    reveal = setTimeout(() => stage.classList.add("is-revealing"), 1490);
    clearTimeout(deadline);
    deadline = setTimeout(finish, 4050);
    window.addEventListener("resize", () => {
      if (Math.abs(overlay.clientWidth-width)>2 || Math.abs(overlay.clientHeight-height)>100) finish();
    }, { signal });
  }

  async function run() {
    try {
      // Let the large Earth textures upload before the first pen stroke.
      // Slow connections must not block the intro.
      const ready = Promise.all([document.fonts.ready, stage.preparingWorlds]);
      await Promise.race([ready, new Promise(resolve => setTimeout(resolve, 1000))]);
      // Let the browser present the prepared scene before starting the timeline.
      await new Promise(requestAnimationFrame);
      start();
    } catch (error) { console.warn(error); finish(); }
  }
  if (document.readyState === "complete") run();
  else document.addEventListener("DOMContentLoaded", run, { once:true, signal });
})();
