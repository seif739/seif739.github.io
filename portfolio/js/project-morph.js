/* Project card launch · convertToPath circle → arrow on hover/focus */
(function () {
  const gsap = window.gsap;
  const MorphSVGPlugin = window.MorphSVGPlugin;
  if (!gsap || !MorphSVGPlugin) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  gsap.registerPlugin(MorphSVGPlugin);

  const cards = document.querySelectorAll("#projects .project-card");
  if (!cards.length) return;

  cards.forEach((card) => {
    const shape = card.querySelector(".project-card__morph-shape");
    const arrow = card.querySelector(".project-card__morph-arrow");
    if (!shape || !arrow) return;

    MorphSVGPlugin.convertToPath(shape);
    const path = card.querySelector(".project-card__morph-shape");
    if (!path) return;

    const origin = path.getAttribute("d");
    let open = false;

    const showArrow = () => {
      gsap.set(path, {
        morphSVG: arrow,
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      });
      open = true;
    };

    if (reduced) {
      showArrow();
      return;
    }

    const toArrow = () => {
      if (open) return;
      open = true;
      gsap.to(path, {
        morphSVG: arrow,
        duration: 0.4,
        ease: "power2.inOut",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      });
    };

    const toDot = () => {
      if (!open) return;
      open = false;
      gsap.to(path, {
        morphSVG: origin,
        duration: 0.4,
        ease: "power2.inOut",
        fill: "currentColor",
        stroke: "none",
      });
    };

    card.addEventListener("pointerenter", toArrow);
    card.addEventListener("pointerleave", toDot);
    card.addEventListener("focus", toArrow);
    card.addEventListener("blur", toDot);
  });
})();
