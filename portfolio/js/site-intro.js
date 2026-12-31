/* Monogram and name intro · Seif Al Qutob */
(function () {
  const root = document.documentElement;
  const overlay = document.getElementById("siteIntro");
  const wordEl = document.getElementById("siteIntroWord");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const finish = () => {
    root.classList.remove("site-intro-pending", "site-intro-active");
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  };

  if (reduced.matches || !overlay || !wordEl) {
    finish();
    return;
  }

  const boot = () => {
    if (reduced.matches) return finish();

    const name = wordEl.textContent;
    wordEl.textContent = "";
    Array.from(name).forEach((ch, index) => {
      const span = document.createElement("span");
      span.textContent = ch === " " ? "\u00a0" : ch;
      span.style.setProperty("--delay", (895 + index * 54) + "ms");
      wordEl.appendChild(span);
    });

    root.classList.add("site-intro-active");
    root.classList.remove("site-intro-pending");
    // Wait for the overlay fade only, including cancellation on reduced motion.
    const exit = overlay.getAnimations().find(animation => animation.animationName === "intro-exit");
    if (exit) exit.finished.then(finish, finish);
    else finish();
  };

  /* Start the wordmark only once the heavy setup (scroll triggers, Three.js parse, shader compile)
     has run, otherwise the letters stutter. Two frames let that work paint before timing begins. */
  const settle = (cb) => requestAnimationFrame(() => requestAnimationFrame(cb));
  const SETUP_TIMEOUT_MS = 2500;
  const start = () => {
    const pending = [
      ["__cinematicPending", "__cinematicReady", "cinematic:ready"],
      ["__heroScenePending", "__heroSceneReady", "hero-scene:ready"],
    ].filter(([p, r]) => window[p] && !window[r]);
    let left = pending.length;
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      settle(boot);
    };
    if (!left) {
      go();
      return;
    }
    pending.forEach(([, , evt]) => window.addEventListener(evt, () => { if (--left === 0) go(); }, { once: true }));
    window.setTimeout(go, SETUP_TIMEOUT_MS);
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
