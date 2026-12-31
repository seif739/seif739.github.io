/* CSS starts on first paint, independently of the deferred libraries and WebGL. */
(function () {
  const root = document.documentElement;
  const overlay = document.getElementById("siteIntro");

  function finish() {
    root.classList.remove("site-intro-pending");
    window.dispatchEvent(new CustomEvent("site-intro:done"));
  }

  // Reduced motion skips the overlay. A preference change cancels an active fade.
  const exit = overlay?.getAnimations?.().find(a => a.animationName === "intro-exit");
  if (!exit) return finish();

  exit.finished.then(finish, finish);
})();
