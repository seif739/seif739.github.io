/* CSS starts on first paint, independently of the deferred libraries and WebGL. */
(function () {
  const root = document.documentElement;
  const overlay = document.getElementById("siteIntro");

  function finish() {
    root.classList.remove("site-intro-pending", "site-intro-active");
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  }

  // Reduced motion skips the overlay. A preference change cancels an active fade.
  const exit = overlay?.getAnimations?.().find(a => a.animationName === "intro-exit");
  if (!exit) return finish();

  // Paint the page behind the completed name before the overlay fades.
  function uncover() {
    root.classList.add("site-intro-active");
  }
  const sweep = overlay.querySelector(".site-intro__wipe")?.getAnimations()[0];
  if (sweep) sweep.finished.then(uncover, () => {});
  else uncover();
  exit.finished.then(finish, finish);
})();
