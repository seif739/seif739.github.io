/* =========================================================
   Cinematic scroll · Lenis + GSAP ScrollTrigger
   Spyker / White Desert inspired scrub + chapter-specific reveals
   ========================================================= */
(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced || !window.gsap || !window.ScrollTrigger) return;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  const finePointer = window.matchMedia("(pointer: fine)");
  const root = document.documentElement;
  root.classList.add("has-cinematic");

  let lenis = null;
  let ctx = null;

  /* ---------- Lenis smooth scroll ---------- */
  const enableLenis =
    typeof window.Lenis === "function" &&
    (finePointer.matches || window.matchMedia("(min-width: 900px)").matches);

  if (enableLenis) {
    /* lerp follows the wheel frame by frame; a fixed duration made every tick trail behind the hand. */
    lenis = new window.Lenis({
      lerp: 0.12,
      smoothWheel: true,
      touchMultiplier: 1.35,
    });
    lenis.on("scroll", ScrollTrigger.update);
    /* Prioritized so Lenis scrolls before GSAP renders; otherwise its scrollTo forces a second style recalc per frame. */
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    }, false, true);
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
    root.classList.add("has-lenis");
  }

  const scrollToY = (y, opts = {}) => {
    const done = () => {
      if (typeof opts.onComplete === "function") opts.onComplete();
      window.dispatchEvent(new CustomEvent("cinematic-scroll-end"));
    };
    if (lenis) {
      lenis.scrollTo(y, {
        offset: 0,
        immediate: !!opts.immediate,
        duration: opts.duration ?? 2.35,
        easing: (t) => 1 - Math.pow(1 - t, 4),
        onComplete: done,
      });
      return;
    }
    window.scrollTo({ top: y, behavior: opts.immediate ? "auto" : "smooth" });
    window.setTimeout(done, opts.immediate ? 0 : 500);
  };
  window.__cinematicScrollTo = scrollToY;

  const splitWords = (el) => {
    if (!el) return null;
    if (el.dataset.cineSplit === "1") {
      return Array.from(el.querySelectorAll(".cine-word__inner"));
    }
    const raw = (el.textContent || "").trim();
    if (!raw) return null;
    el.dataset.cineSplit = "1";
    el.setAttribute("aria-label", raw);
    el.textContent = "";

    const wordSpans = [];
    raw.split(/(\s+)/).forEach((piece) => {
      if (/^\s+$/.test(piece)) {
        el.appendChild(document.createTextNode(piece));
        return;
      }
      const outer = document.createElement("span");
      outer.className = "cine-word";
      outer.setAttribute("aria-hidden", "true");
      const inner = document.createElement("span");
      inner.className = "cine-word__inner";
      inner.textContent = piece;
      outer.appendChild(inner);
      el.appendChild(outer);
      wordSpans.push(inner);
    });
    return wordSpans;
  };

  const unsplitWords = (el) => {
    if (!el || el.dataset.cineSplit !== "1") return;
    el.textContent = el.textContent || el.getAttribute("aria-label") || "";
    delete el.dataset.cineSplit;
    el.removeAttribute("aria-label");
  };

  const markRevealed = (el) => {
    if (!el) return;
    el.classList.add("is-visible", "is-settled");
    el.querySelectorAll(".tag-list li").forEach((tag) => tag.classList.add("is-visible"));
  };

  const isDesktop = () => window.matchMedia("(min-width: 960px)").matches;

  const bindMagnetic = () => {
    if (!finePointer.matches) return () => {};
    const nodes = Array.from(document.querySelectorAll("[data-magnetic]"));
    const strength = 14;
    const cleanups = nodes.map((el) => {
      const onMove = (e) => {
        if (window.__pointerStill) return;
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.setProperty("--mx", `${(x / r.width) * strength}px`);
        el.style.setProperty("--my", `${(y / r.height) * strength}px`);
      };
      const onLeave = () => {
        el.style.setProperty("--mx", "0px");
        el.style.setProperty("--my", "0px");
      };
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      return () => {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
        el.style.removeProperty("--mx");
        el.style.removeProperty("--my");
      };
    });
    return () => cleanups.forEach((fn) => fn());
  };

  const bindProjectSpotlight = () => {
    if (!finePointer.matches) return () => {};
    const cards = Array.from(document.querySelectorAll("#projects .project-card"));
    const cleanups = cards.map((card) => {
      const onMove = (e) => {
        if (window.__pointerStill) return;
        const r = card.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        card.style.setProperty("--spot-x", `${x}%`);
        card.style.setProperty("--spot-y", `${y}%`);
        card.classList.add("is-spotlit");
      };
      const onLeave = () => {
        card.classList.remove("is-spotlit");
        card.style.setProperty("--spot-x", "50%");
        card.style.setProperty("--spot-y", "40%");
      };
      card.addEventListener("pointermove", onMove);
      card.addEventListener("pointerleave", onLeave);
      return () => {
        card.removeEventListener("pointermove", onMove);
        card.removeEventListener("pointerleave", onLeave);
        card.classList.remove("is-spotlit");
      };
    });
    return () => cleanups.forEach((fn) => fn());
  };

  let unbindMagnetic = () => {};
  let unbindSpotlight = () => {};

  const build = () => {
    if (ctx) ctx.revert();
    unbindMagnetic();
    unbindSpotlight();
    document.querySelectorAll("[data-cine-split='1']").forEach(unsplitWords);
    unbindMagnetic = bindMagnetic();
    unbindSpotlight = bindProjectSpotlight();

    ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      const desktop = isDesktop();

      /* Hero exit · content fades with opacity only (never visibility:hidden) */
      const hero = document.querySelector(".hero");
      const inner = document.querySelector(".hero__inner");
      const ambient = document.querySelector(".hero__ambient");
      const heroWave = document.querySelector(".hero__wave");
      const name = document.querySelector(".hero__name");
      if (name) gsap.set(name, { clearProps: "transform,opacity,scale,y,yPercent" });

      if (hero && inner) {
        gsap.set(inner, { clearProps: "transform,opacity,visibility" });
        gsap.set(inner, { opacity: 1, y: 0, scale: 1, visibility: "visible" });
        if (ambient) gsap.set(ambient, { clearProps: "transform" });

        const restoreHero = () => {
          gsap.set(inner, {
            opacity: 1,
            y: 0,
            scale: 1,
            visibility: "visible",
          });
          inner.style.visibility = "visible";
          inner.style.opacity = "1";
        };

        gsap.fromTo(
          inner,
          { y: 0, opacity: 1, scale: 1 },
          {
            y: 72,
            opacity: 0,
            scale: 0.988,
            ease: "none",
            immediateRender: true,
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: true,
              invalidateOnRefresh: true,
              onRefresh: (self) => { if (self.progress === 0) restoreHero(); },
              onLeaveBack: restoreHero,
              onUpdate: (self) => {
                /* Never leave visibility:hidden; restore fully near top */
                inner.style.visibility = "visible";
                if (self.progress <= 0.015) restoreHero();
              },
            },
          }
        );

        if (ambient) {
          gsap.fromTo(
            ambient,
            { y: 0 },
            {
              y: 48,
              ease: "none",
              immediateRender: false,
              scrollTrigger: {
                trigger: hero,
                start: "top top",
                end: "bottom top",
                scrub: 0.55,
                invalidateOnRefresh: true,
              },
            }
          );
        }
        if (heroWave) {
          gsap.fromTo(
            heroWave,
            { yPercent: 0 },
            {
              yPercent: 8,
              ease: "none",
              scrollTrigger: {
                trigger: hero,
                start: "top top",
                end: "bottom top",
                scrub: 0.6,
              },
            }
          );
        }

      }

      /* Section heads · unique choreography per chapter */
      const headRecipes = {
        about: { scrub: 1.25, rotate: 0, yPercent: 130, mode: "rise" },
        skills: { scrub: 1.1, rotate: -3, yPercent: 140, mode: "tilt" },
        experience: { scrub: 1.35, rotate: 0, yPercent: 110, mode: "mask" },
        testimonials: { scrub: 1.05, rotate: 2, yPercent: 120, mode: "soft" },
        projects: { scrub: 1.45, rotate: 0, yPercent: 150, mode: "epic" },
        contact: { scrub: 1.2, rotate: 0, yPercent: 125, mode: "center" },
      };

      document.querySelectorAll(".section__head").forEach((head) => {
        const section = head.closest("section");
        const sid = section?.id || "";
        const recipe = headRecipes[sid] || headRecipes.about;
        const index = head.querySelector(".section__index");
        const title = head.querySelector(".section__title");
        const subtitle = head.querySelector(".section__subtitle");
        const words = splitWords(title);
        markRevealed(head);
        gsap.set(head, { autoAlpha: 1, clearProps: "filter,transform" });
        gsap.set(head, { "--head-line": 0 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: head,
            start: "top 88%",
            end: recipe.mode === "epic" ? "top 22%" : "top 30%",
            scrub: desktop ? recipe.scrub : false,
            toggleActions: desktop ? undefined : "play none none none",
            once: !desktop,
          },
        });

        if (index) {
          gsap.set(index, { autoAlpha: 0, y: 28, letterSpacing: "0.7em" });
          tl.to(index, { autoAlpha: 1, y: 0, letterSpacing: "0.32em", ease: "none" }, 0);
        }

        if (words && words.length) {
          if (recipe.mode === "mask" || recipe.mode === "epic") {
            gsap.set(words, { yPercent: recipe.yPercent, autoAlpha: 0.15 });
            tl.to(words, { yPercent: 0, autoAlpha: 1, stagger: 0.06, ease: "none" }, 0.05);
          } else if (recipe.mode === "tilt") {
            gsap.set(words, {
              yPercent: recipe.yPercent,
              rotate: recipe.rotate,
              scale: 0.94,
            });
            tl.to(
              words,
              { yPercent: 0, rotate: 0, scale: 1, stagger: 0.055, ease: "none" },
              0.05
            );
          } else {
            gsap.set(words, { yPercent: recipe.yPercent, rotate: recipe.rotate || 0 });
            tl.to(words, { yPercent: 0, rotate: 0, stagger: 0.05, ease: "none" }, 0.05);
          }
        } else if (title) {
          gsap.set(title, { autoAlpha: 0, y: 56 });
          tl.to(title, { autoAlpha: 1, y: 0, ease: "none" }, 0.05);
        }

        tl.to(head, { "--head-line": 1, ease: "none" }, 0.18);

        if (subtitle) {
          gsap.set(subtitle, { autoAlpha: 0, y: 32, clipPath: "inset(0 0 100% 0)" });
          tl.to(
            subtitle,
            { autoAlpha: 1, y: 0, clipPath: "inset(0 0 0% 0)", ease: "none" },
            0.28
          );
        }
      });

      /* Generic leftover reveals */
      gsap.utils
        .toArray(".reveal")
        .filter((el) => {
          if (el.closest(".hero")) return false;
          if (el.classList.contains("section__head")) return false;
          if (el.classList.contains("timeline__item")) return false;
          if (el.classList.contains("contact")) return false;
          return true;
        })
        .forEach((el) => {
          gsap.fromTo(
            el,
            { autoAlpha: 0, y: 56, clipPath: "inset(12% 0 0 0)" },
            {
              autoAlpha: 1,
              y: 0,
              clipPath: "inset(0% 0 0 0)",
              duration: 1.2,
              ease: "power3.out",
              scrollTrigger: {
                trigger: el,
                start: "top 88%",
                toggleActions: "play none none none",
                onEnter: () => markRevealed(el),
              },
            }
          );
        });

      /* Experience · side-entry chapters */
      gsap.utils.toArray(".timeline__item.reveal").forEach((item, i) => {
        const card = item.querySelector(".timeline__card");
        gsap.fromTo(
          item,
          {
            autoAlpha: 0,
            x: desktop ? (i % 2 === 0 ? -56 : -28) : 0,
            y: 28,
            clipPath: "inset(0 0 0 28%)",
          },
          {
            autoAlpha: 1,
            x: 0,
            y: 0,
            clipPath: "inset(0 0 0 0%)",
            duration: 1.15,
            ease: "power3.out",
            scrollTrigger: {
              trigger: item,
              start: "top 86%",
              toggleActions: "play none none none",
              onEnter: () => markRevealed(item),
            },
          }
        );
        if (card && desktop) {
          gsap.fromTo(
            card,
            { rotateX: 6, transformOrigin: "left center" },
            {
              rotateX: 0,
              ease: "none",
              scrollTrigger: {
                trigger: item,
                start: "top 90%",
                end: "top 45%",
                scrub: 1.1,
              },
            }
          );
        }
      });

      /* Contact · scale settle + title rise */
      const contact = document.querySelector(".contact.reveal");
      if (contact) {
        const title = contact.querySelector(".contact__title");
        const words = splitWords(title);
        gsap.set(contact, { autoAlpha: 0, y: 72, scale: 1.04 });
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: contact,
            start: "top 86%",
            toggleActions: "play none none none",
            onEnter: () => markRevealed(contact),
          },
        });
        tl.to(
          contact,
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 1.2,
            ease: "power3.out",
          },
          0
        );
        if (words && words.length) {
          gsap.set(words, { yPercent: 120 });
          tl.to(
            words,
            {
              yPercent: 0,
              duration: 0.95,
              stagger: 0.055,
              ease: "power3.out",
            },
            0.12
          );
        }
      }

      /* Ambient + soft mist parallax */
      const pageAmbient = document.querySelector(".bg-ambient");
      const mistNodes = gsap.utils.toArray(".atelier-mist");

      if (pageAmbient) {
        gsap.to(pageAmbient, {
          yPercent: 4,
          ease: "none",
          scrollTrigger: {
            trigger: document.body,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.8,
          },
        });
      }
      mistNodes.forEach((node, i) => {
        gsap.to(node, {
          yPercent: i % 2 === 0 ? 10 : -8,
          ease: "none",
          scrollTrigger: {
            trigger: document.body,
            start: "top top",
            end: "bottom bottom",
            scrub: 2 + i * 0.15,
          },
        });
      });
    });

    ScrollTrigger.refresh();
    if (typeof window.__updateActiveNav === "function") window.__updateActiveNav();
    if (!window.__cinematicReady) {
      window.__cinematicReady = true;
      window.dispatchEvent(new CustomEvent("cinematic:ready"));
    }
  };

  /* Building splits headings and measures every trigger (a long task). Do it while the
     wordmark overlay still covers the page; site-intro.js waits for cinematic:ready. */
  window.__cinematicPending = true;
  const whenReady = () => {
    const start = () => {
      window.setTimeout(build, 30);
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(start).catch(start);
    } else {
      start();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", whenReady, { once: true });
  } else {
    whenReady();
  }

  document.addEventListener("languagechange", () => {
    window.setTimeout(build, 50);
  });

  document.querySelectorAll(".work-copy details").forEach((note) => {
    note.addEventListener("toggle", () => ScrollTrigger.refresh());
  });
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
