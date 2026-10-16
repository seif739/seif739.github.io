/* Wordmark → void intro · Seif Al Qutob */
(function () {
  const root = document.documentElement;
  const overlay = document.getElementById("siteIntro");
  const wordEl = document.getElementById("siteIntroWord");
  const ruleEl = document.getElementById("siteIntroRule");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const finish = () => {
    root.classList.remove("site-intro-pending", "site-intro-active");
    if (overlay) {
      overlay.classList.add("is-done");
      overlay.setAttribute("aria-hidden", "true");
    }
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  };

  if (reduced || !overlay || !wordEl || !ruleEl) {
    root.classList.remove("site-intro-pending", "site-intro-active");
    if (overlay) overlay.classList.add("is-done");
    window.dispatchEvent(new CustomEvent("site-intro:done"));
    return;
  }

  const boot = () => {
    const gsap = window.gsap;
    if (!gsap) {
      finish();
      return;
    }

    overlay.setAttribute("aria-hidden", "false");
    root.classList.add("site-intro-active");
    root.classList.remove("site-intro-pending");

    wordEl.textContent = "";
    "Seif Al Qutob".split("").forEach((ch) => {
      const span = document.createElement("span");
      span.textContent = ch === " " ? "\u00a0" : ch;
      wordEl.appendChild(span);
    });

    const letters = wordEl.querySelectorAll("span");
    gsap.set(overlay, { autoAlpha: 1 });
    gsap.set(ruleEl, { width: 0, opacity: 0 });

    gsap
      .timeline({
        onComplete: () => {
          gsap.to(overlay, {
            autoAlpha: 0,
            duration: 0.35,
            ease: "power2.inOut",
            onComplete: finish,
          });
        },
      })
      .from(letters, {
        y: 18,
        opacity: 0,
        stagger: 0.022,
        duration: 0.42,
        ease: "power2.out",
      })
      .to(
        letters,
        {
          y: 0,
          scaleX: 0.12,
          opacity: 0,
          stagger: 0.01,
          duration: 0.38,
          ease: "power2.in",
        },
        "+=0.32"
      )
      .fromTo(
        ruleEl,
        { width: 0, opacity: 1 },
        { width: 112, duration: 0.32, ease: "power2.out" },
        "-=0.12"
      )
      .to(ruleEl, { opacity: 0, duration: 0.28 }, "+=0.18");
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
