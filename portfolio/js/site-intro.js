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
  initial.append(document.getElementById("carvedInitial").content.cloneNode(true));
  const tail = document.createElement("span");
  tail.className = "hero__tail";
  tail.textContent = text.slice(1);
  name.setAttribute("aria-label", text);
  name.replaceChildren(initial, tail);

  if (!root.classList.contains("site-intro-pending")) return;
  const animations = [];
  const ease = "cubic-bezier(.45,0,.16,1)";
  function animate(element, keyframes, delay, duration, easing = ease) {
    const animation = element.animate(keyframes, { delay, duration, easing, fill: "both" });
    animation.pause();
    animations.push(animation);
    return animation;
  }

  function finish() {
    if (!root.classList.contains("site-intro-pending")) return;
    motion.removeEventListener("change", finish);
    window.removeEventListener("resize", resized);
    animations.forEach(animation => animation.cancel());
    root.classList.remove("site-intro-pending", "signature-playing");
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  }

  const width = innerWidth;
  const height = innerHeight;
  function resized() {
    if (innerWidth !== width || Math.abs(innerHeight - height) > 100) finish();
  }

  // Sample the curves once. The browser then interpolates transforms on its own timeline.
  function along(path, count, scale = 1) {
    const length = path.getTotalLength();
    return Array.from({ length: count + 1 }, (_, index) => {
      const p = path.getPointAtLength(length * index / count);
      return { transform: `translate(${p.x}px, ${p.y}px) scale(${scale})` };
    });
  }

  function fly(id, x, y, controlX, controlY, endX, endY) {
    const spark = document.getElementById(id);
    const arc = document.createElementNS("http://www.w3.org/2000/svg", "path");
    arc.setAttribute("d", `M${x} ${y} Q${controlX} ${controlY} ${endX} ${endY}`);
    const frames = along(arc, 48, .8);
    frames.forEach((frame, index) => { frame.offset = index / 48 * .87; });
    frames.push({ transform: `translate(${endX}px, ${endY}px) scale(1.65)` });
    animate(spark, frames, 2310, 1020, "cubic-bezier(.4,0,.42,1)");
    animate(spark, [{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1 }], 2290, 1040);
  }

  function reveal() {
    const mark = initial.querySelector("svg");
    const guide = mark.querySelector("#scribe");
    const letter = mark.getBoundingClientRect();
    const box = name.getBoundingClientRect();
    const midX = width / 2;
    const midY = height / 2;
    const dx = midX - box.left - box.width / 2;
    const dy = midY - letter.top - letter.height / 2;
    const radius = (box.width - letter.width) / 2;
    const size = Math.min(width * .48, height * .6, 540) / letter.height;
    const draw = "cubic-bezier(.36,.04,.28,1)";
    const sweep = "cubic-bezier(.54,0,.2,1)";

    animate(guide, [{ strokeDashoffset: 1.01 }, { strokeDashoffset: 0 }], 0, 940, draw);
    const pen = mark.querySelector(".s-pen");
    animate(pen, along(guide, 90, .68), 0, 940, draw);
    animate(pen, [{ opacity: 1 }, { opacity: 0 }], 930, 260);
    const glint = mark.querySelector(".s-glint");
    animate(glint, along(guide, 48, .48), 740, 690);
    animate(glint, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], 740, 690);
    animate(mark.querySelector(".s-orbit"), [
      { opacity: 0 }, { opacity: .65, offset: .45 }, { opacity: 0 }
    ], 40, 1390, "linear");
    const drawing = animations.slice();
    animate(mark.querySelector(".s-ice"), [{ opacity: 0 }, { opacity: .74 }], 1020, 590);
    animate(mark, [{ transform: `scale(${size})` }, { transform: "scale(1)" }], 940, 600);
    animate(initial, [
      { transform: `translateX(${radius}px)`, easing: ease },
      { transform: `translateX(${2 * radius}px)`, offset: 600 / 1360, easing: sweep },
      { transform: "translateX(0)" }
    ], 940, 1360, "linear");
    animate(tail, [
      { clipPath: "inset(-25% -5% -25% 105%)" },
      { clipPath: "inset(-25% -5% -25% 0%)" }
    ], 1540, 760, sweep);
    const landing = animate(name, [
      { transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }
    ], 2310, 1020);

    const stageBox = stage.getBoundingClientRect();
    const { horizon, pearlX, pearlY } = stage.worldTargets();
    const start = letter.left + dx;
    fly("terraSpark", start + letter.width * .09, midY + letter.height * .32,
      width * .04, midY + height * .25, stageBox.left + stageBox.width / 2, stageBox.top + horizon);
    fly("lumenSpark", start + letter.width * .86, midY - letter.height * .38,
      midX, height * .025, stageBox.left + pearlX, stageBox.top + pearlY);

    // A cold first paint can consume most of the stroke. Limit the distance
    // drawn per frame until the chrome is complete, then let the compositor
    // run the sweep and flights independently of the WebGL setup.
    name.parentElement.classList.add("signature-ready");
    let previous;
    let elapsed = 0;
    function drawFrame(now) {
      if (!root.classList.contains("site-intro-pending")) return;
      elapsed += Math.min(34, now - (previous ?? now));
      previous = now;
      if (elapsed < 880) {
        for (const animation of drawing) animation.currentTime = elapsed;
        requestAnimationFrame(drawFrame);
        return;
      }
      root.classList.add("signature-playing");
      for (const animation of animations) {
        animation.currentTime = 880;
        animation.play();
      }
    }
    requestAnimationFrame(drawFrame);
    motion.addEventListener("change", finish);
    window.addEventListener("resize", resized);
    landing.onfinish = () => {
      // Keep the cores visible until WebGL submits its first frame.
      overlay.classList.add("is-landing");
      for (const spark of overlay.children) {
        spark.style.transform = getComputedStyle(spark).transform;
      }
      function dissolve() {
        clearTimeout(timeout);
        stage.removeEventListener("worlds:visible", dissolve);
        overlay.classList.add("is-dissolving");
      }
      const timeout = setTimeout(dissolve, 1500);
      stage.addEventListener("worlds:visible", dissolve, { once: true });
      overlay.addEventListener("animationend", () => overlay.remove(), { once: true });
      finish();
      if (stage.classList.contains("no-webgl")) dissolve();
    };
  }

  if (motion.matches || !name.animate || (location.hash && location.hash !== "#home")) finish();
  else {
    try { reveal(); }
    catch (error) {
      console.error(error);
      finish();
    }
  }
})();
