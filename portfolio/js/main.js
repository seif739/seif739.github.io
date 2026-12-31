/* =========================================================
   Seif Al Qutob · Portfolio interactions
   Vanilla JS, no dependencies. Each feature is isolated so
   it's easy to extend or remove.
   ========================================================= */

(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cinematicScroll = !prefersReduced && Boolean(window.gsap && window.ScrollTrigger);
  window.__portfolioCinematic = cinematicScroll;

  const syncPageVisibility = () => {
    document.documentElement.classList.toggle("is-page-hidden", document.hidden);
  };
  document.addEventListener("visibilitychange", syncPageVisibility);
  syncPageVisibility();

  /* ---------- Synthetic pointer moves ----------
     Browsers fire pointermove after every scroll frame with an unchanged cursor position.
     Hover effects check window.__pointerStill so scrolling doesn't restyle cards under the cursor. */
  let pointerX = NaN;
  let pointerY = NaN;
  window.__pointerStill = false;
  window.addEventListener("pointermove", (e) => {
    window.__pointerStill = e.clientX === pointerX && e.clientY === pointerY;
    pointerX = e.clientX;
    pointerY = e.clientY;
  }, { capture: true, passive: true });

  /* ---------- Pause looping decorations outside the viewport ----------
     Browsers keep ticking CSS animations in sections you can't see; motion.css pauses .is-offscreen. */
  if ("IntersectionObserver" in window) {
    const offscreenObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-offscreen", !entry.isIntersecting));
    }, { rootMargin: "15% 0px 15% 0px" });
    document.querySelectorAll("main > section, .footer").forEach((el) => offscreenObserver.observe(el));
  }

  // Keep keyboard focus visible without painting a ring on pointer clicks
  // or the programmatic focus restored after the portal animation.
  document.addEventListener("pointerdown", () => document.documentElement.classList.add("pointer-focus"), true);
  document.addEventListener("keydown", () => document.documentElement.classList.remove("pointer-focus"), true);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Horizontally scrolling project gallery ---------- */
  function initGallery() {
    const gallery = document.querySelector(".work-gallery");
    if (!gallery) return;
    const track = gallery.querySelector(".work-track");
    const controls = document.querySelector(".work-controls");
    const planets = Array.from(track.querySelectorAll(".work-planet"));
    const backs = planets.map(planet => document.getElementById(planet.getAttribute("aria-controls")));
    const section = gallery.closest("section");
    const stage = gallery.closest(".work-stage");
    const header = document.getElementById("nav");
    const count = controls.querySelector(".work-count");
    const last = planets.length - 1;
    const clamp = value => Math.max(0, Math.min(1, value));
    const format = n => String(n).padStart(2, "0");
    let current = -1;
    let opened = -1;
    let gesture;
    let transition = null;
    let travel = 0, approach = 0;
    let range = 0;
    let position = 0;
    let frame = 0;
    let previous = 0;

    function paint(progress) {
      position = progress;
      gallery.dataset.progress = progress;
      track.scrollLeft = progress * range;
      const active = Math.round(progress * last);
      if (active !== current) {
        current = active;
        count.textContent = format(current + 1) + " / " + format(last + 1);
      }
      planets.forEach((planet, i) => {
        const weight = clamp(1 - Math.abs(i - progress * last));
        const offset = i - progress * last;
        planet.style.setProperty("--planet-rise", -offset * 9 + "%");
        planet.style.setProperty("--planet-scale", .74 + .26 * weight);
        planet.style.setProperty("--planet-opacity", .7 + .3 * weight);
        planet.style.setProperty("--planet-weight", weight);
      });
    }

    function measure() {
      if (opened !== -1) return;
      range = track.scrollWidth - track.clientWidth;
      section.classList.toggle("has-travel", !reducedMotion.matches && range > 0 &&
        opened === -1 && stage.offsetHeight <= innerHeight - header.offsetHeight + 2);
      const runway = section.offsetHeight - stage.offsetHeight;
      approach = runway * .22;
      travel = runway - approach;
      paint(travel ? clamp((distance() - approach) / travel) : position);
    }

    // Only the distance travelled while the stage is pinned moves the planets.
    // Keep the page's normal scroll physics on approach and at both exits.
    function distance() {
      return header.offsetHeight - section.getBoundingClientRect().top;
    }
    function glide(now) {
      frame = 0;
      if (opened !== -1 || !travel) return;
      const delta = distance() - approach;
      const target = clamp(delta / travel);
      const dt = previous ? now - previous : 16;
      const next = position + (target - position) * (1 - Math.exp(-dt / 92));
      if (Math.abs(next - target) < .001) {
        if (target !== position) paint(target);
        previous = 0;
      } else {
        paint(next);
        previous = now;
        frame = requestAnimationFrame(glide);
      }
    }
    function followPage() {
      if (!frame && travel && opened === -1) frame = requestAnimationFrame(glide);
    }
    function scrollPage(top, instant) {
      if (window.__lenis) window.__lenis.scrollTo(top, { immediate: instant, duration: .62 });
      else window.scrollTo({ top, behavior: instant ? "instant" : "smooth" });
    }
    function go(index) {
      const progress = clamp(index / last);
      if (travel) scrollPage(window.scrollY - distance() + approach + progress * travel, false);
      else paint(progress);
    }

    let resumeScroll = false;
    const loadWorlds = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      loadWorlds.disconnect();
      import("./gallery-worlds.js?v=1")
        .then(module => module.mountGalleryWorlds(gallery))
        .catch(error => console.warn("Using still project artwork", error));
    }, { rootMargin: "450px" });
    loadWorlds.observe(gallery);

    function setPanel(index, visible) {
      const panel = backs[index];
      if (visible) opened = index;
      const video = panel.querySelector("video");
      if (visible) {
        resumeScroll = window.__lenis && !window.__lenis.isStopped;
        if (resumeScroll) window.__lenis.stop();
        document.documentElement.classList.add("project-open");
        panel.showModal();
        panel.scrollTop = 0;
        if (!reducedMotion.matches) video.play().catch(() => {});
      } else {
        video.pause();
        panel.close();
        panel.querySelector("details").open = false;
        document.documentElement.classList.remove("project-open");
        if (resumeScroll) window.__lenis.start();
        opened = -1;
        followPage();
      }
    }

    // Sample a single path for the planet and the recording. Both follow the
    // same center and diameter until the circular window opens into the card.
    function portal(index, panel, start, opacity) {
      const image = planets[index].querySelector(".planet-surface");
      const preview = panel.querySelector(".work-preview");
      const bounds = panel.getBoundingClientRect();
      const end = preview.getBoundingClientRect();
      const x = start.left + start.width / 2;
      const y = start.top + start.height / 2;
      const endX = end.left + end.width / 2;
      const endY = end.top + end.height / 2;
      // The rendered planets have a transparent atmospheric margin.
      const diameter = start.width * .85;
      const peak = Math.min(bounds.width * .95, bounds.height * .93, diameter * 1.62);
      const source = image.querySelector("canvas");
      let orbit = image.querySelector("img").cloneNode();
      if (source && gallery.classList.contains("has-worlds")) {
        const still = document.createElement("canvas");
        still.width = source.width;
        still.height = source.height;
        still.getContext("2d").drawImage(source, 0, 0);
        orbit = still;
      }
      orbit.className = "work-orbit";
      orbit.style.cssText = `left:${x - bounds.left - start.width/2}px;top:${y - bounds.top + panel.scrollTop - start.height/2}px;width:${start.width}px`;
      orbit.dataset.world = index;
      panel.append(orbit);
      image.style.visibility = "hidden";
      const mix = (a, b, t) => a + (b - a) * t;
      const ease = (t, from, to) => {
        const u = Math.max(0, Math.min(1, (t - from) / (to - from)));
        return u * u * (3 - 2 * u);
      };
      const sphere = [], windowFrames = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const dive = ease(t, 0, .56);
        const settle = ease(t, .30, .93);
        const reveal = ease(t, .26, .59);
        const shape = ease(t, .46, .93);
        const cx = mix(mix(x, bounds.left + bounds.width / 2, dive), endX, settle);
        const cy = mix(mix(y, bounds.top + bounds.height * .49, dive), endY, settle);
        const size = mix(diameter, peak, dive);
        sphere.push({
          transform: `translate(${cx-x}px,${cy-y}px) scale(${size/diameter})`,
          opacity: (1 - reveal) * mix(opacity, 1, dive)
        });
        // Uniform scaling keeps the recording undistorted as its sides emerge.
        const scale = mix(size / end.height, 1, shape);
        const inset = (end.width - end.height) * .5 * (1 - shape);
        const radius = mix(end.height / 2, 8, shape);
        windowFrames.push({
          transform: `translate(${cx-endX}px,${cy-endY}px) scale(${scale})`,
          clipPath: `inset(0px ${inset}px round ${radius}px)`,
          opacity: reveal
        });
      }
      const timing = { duration: 1300, fill: "both" };
      const details = [...panel.querySelectorAll(".work-copy > *"),
        panel.querySelector(".work-close")];
      const animations = [
        orbit.animate(sphere, timing),
        preview.animate(windowFrames, timing),
        preview.querySelector("video").animate([
          { transform: "scale(1.24)" },
          { transform: "scale(1.24)", offset: .46, easing: "ease-in-out" },
          { transform: "scale(1)" }
        ], timing),
        track.animate([{ opacity: 1 }, { opacity: 0, offset: .28 }, { opacity: 0 }], timing),
        ...details.map((el, i) => {
          const delay = .07 * i / details.length;
          return el.animate([
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 0, transform: "translateY(12px)", offset: .74 + delay, easing: "ease-out" },
            { opacity: 1, transform: "translateY(0)", offset: .93 + delay },
            { opacity: 1, transform: "translateY(0)" }
          ], timing);
        })
      ];
      return {
        animations,
        clear() {
          animations.forEach(animation => animation.cancel());
          orbit.remove();
          image.style.visibility = "";
        }
      };
    }

    function showProject(index, show) {
      const planet = planets[index];
      const panel = backs[index];
      const close = panel.querySelector(".work-close");
      if (transition) {
        if (transition.show !== show) {
          transition.show = show;
          panel.classList.toggle("is-closing", !show);
          transition.animations.forEach(animation => animation.reverse());
        }
        return;
      }
      const image = planet.querySelector(".planet-surface");
      const start = image.getBoundingClientRect();
      const opacity = Number(getComputedStyle(planet).opacity);
      panel.classList.toggle("is-closing", !show);
      if (show) setPanel(index, true);
      track.inert = controls.inert = true;
      gallery.classList.add("is-diving");
      planet.setAttribute("aria-expanded", "true");

      function finish(visible) {
        track.inert = controls.inert = visible;
        planet.setAttribute("aria-expanded", String(visible));
        gallery.classList.remove("is-diving");
        transition?.clear();
        transition = null;
        if (!visible) {
          setPanel(index, false);
          planet.focus({ preventScroll: true });
          measure();
        } else {
          close.focus({ preventScroll: true });
        }
      }

      if (reducedMotion.matches || !image.animate || !start.width) {
        finish(show);
        return;
      }
      transition = portal(index, panel, start, opacity);
      transition.show = show;
      if (!show) transition.animations.forEach(animation => animation.reverse());
      const skip = () => transition.animations.forEach(animation => animation.finish());
      window.addEventListener("resize", skip);
      reducedMotion.addEventListener("change", skip);
      transition.animations[0].onfinish = () => {
        window.removeEventListener("resize", skip);
        reducedMotion.removeEventListener("change", skip);
        finish(transition.show);
      };
    }

    planets.forEach((planet, index) => {
      const back = backs[index];
      const close = back.querySelector(".work-close");
      back.addEventListener("cancel", e => {
        e.preventDefault();
        showProject(index, false);
      });
      back.addEventListener("click", e => {
        if (e.target === back) showProject(index, false);
      });
      close.addEventListener("click", () => showProject(index, false));
      planet.addEventListener("click", () => showProject(index, true));
      planet.addEventListener("focus", () => {
        if (index !== current && opened === -1 && !document.documentElement.classList.contains("pointer-focus")) go(index);
      });
    });
    track.hidden = controls.hidden = false;
    measure();
    function syncVideo() {
      if (opened === -1) return;
      const video = backs[opened].querySelector("video");
      if (document.hidden || reducedMotion.matches) video.pause();
      else video.play().catch(() => {});
    }
    document.addEventListener("visibilitychange", syncVideo);
    reducedMotion.addEventListener("change", syncVideo);
    new ResizeObserver(measure).observe(stage);
    reducedMotion.addEventListener("change", measure);
    window.addEventListener("scroll", followPage, { passive: true });
    gallery.addEventListener("keydown", e => {
      if (opened !== -1) return;
      const target = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: last }[e.key];
      if (target === undefined) return;
      e.preventDefault();
      planets[Math.max(0, Math.min(last, target))].focus({ preventScroll: true });
    });

    function inView() {
      const rect = (travel ? stage : track).getBoundingClientRect();
      return rect.top >= header.offsetHeight - 2 && rect.bottom <= innerHeight + 2;
    }
    function moveTo(progress) {
      if (travel) scrollPage(window.scrollY - distance() + approach + clamp(progress) * travel, true);
      else paint(clamp(progress));
    }
    track.addEventListener("wheel", e => {
      if (e.ctrlKey || !inView() || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
      e.preventDefault();
      e.stopPropagation();
      const delta = (e.deltaX || e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      moveTo((travel ? clamp((distance() - approach) / travel) : position) + delta / range);
    }, { passive: false });

    track.addEventListener("mousedown", e => e.preventDefault());
    track.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0 || !inView()) return;
      gesture = { x: e.clientX, start: position, dragging: false };
    });
    track.addEventListener("pointermove", e => {
      if (!gesture || !e.isPrimary || !e.buttons) return;
      const dx = e.clientX - gesture.x;
      if (!gesture.dragging && Math.abs(dx) < 5) return;
      gesture.dragging = true;
      track.setPointerCapture(e.pointerId);
      track.classList.add("is-dragging");
      moveTo(gesture.start - dx / range);
    });
    function release() {
      gesture = null;
      track.classList.remove("is-dragging");
    }
    track.addEventListener("pointerup", release);
    track.addEventListener("pointercancel", release);
    track.addEventListener("lostpointercapture", e => {
      // Touch transfers implicit capture from the planet to the track.
      if (e.target === track) release();
    });
  }
  initGallery();

  /* ---------- Footer year ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Navbar: mobile toggle ---------- */
  const nav = document.getElementById("nav");
  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");

  if (navToggle && navLinks) {
    const navBackdrop = document.getElementById("navBackdrop");
    let scrollLockY = 0;

    const lockScroll = () => {
      scrollLockY = window.scrollY;
      document.body.classList.add("nav-open");
      document.body.style.top = `-${scrollLockY}px`;
    };

    const unlockScroll = () => {
      document.body.classList.remove("nav-open");
      document.body.style.top = "";
      // The fixed drawer temporarily collapses the document scroll range.
      window.scrollTo({ top: scrollLockY, behavior: "instant" });
      window.__lenis?.resize();
      invalidateGeometry();
    };

    const setMenuOpen = (open) => {
      const isOpen = navLinks.classList.contains("is-open");
      if (open === isOpen) return;

      navLinks.classList.toggle("is-open", open);
      navToggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("nav--menu-open", open);
      if (navBackdrop) {
        navBackdrop.classList.toggle("is-visible", open);
        navBackdrop.setAttribute("aria-hidden", String(!open));
      }
      if (open) lockScroll();
      else unlockScroll();
    };

    const closeMenu = () => setMenuOpen(false);

    navToggle.addEventListener("click", () => {
      setMenuOpen(!navLinks.classList.contains("is-open"));
    });

    if (navBackdrop) {
      navBackdrop.addEventListener("click", closeMenu);
    }

    nav.querySelector(".nav__brand")?.addEventListener("click", closeMenu);
    navLinks.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  }

  /* ---------- Copy contact actions ---------- */
  const copyButtons = document.querySelectorAll("[data-copy-value]");
  const copiedClassTimers = new WeakMap();
  let contactCopyHideTimer = null;
  let contactCopyClearTimer = null;
  let activeContactCopyMsg = null;

  const getCopyText = (key) => {
    const lang = localStorage.getItem("lang") || document.documentElement.getAttribute("lang") || "en";
    return window.PortfolioI18n?.T?.[lang]?.contact?.[key] || window.PortfolioI18n?.T?.en?.contact?.[key] || "";
  };

  const clearContactCopyMsg = (msg) => {
    if (!msg) return;
    msg.classList.remove("is-visible", "is-hiding");
    msg.textContent = "";
  };

  const showCopyMessage = (button, text) => {
    const card = button.closest(".contact__item");
    const msg = card?.querySelector(".contact__copy-msg");
    if (!msg) return;

    window.clearTimeout(contactCopyHideTimer);
    window.clearTimeout(contactCopyClearTimer);

    /* Switching fields must dismiss the previous "Copied" immediately */
    if (activeContactCopyMsg && activeContactCopyMsg !== msg) {
      clearContactCopyMsg(activeContactCopyMsg);
    }

    activeContactCopyMsg = msg;
    msg.classList.remove("is-hiding");
    msg.textContent = text;

    requestAnimationFrame(() => {
      msg.classList.add("is-visible");
    });

    contactCopyHideTimer = window.setTimeout(() => {
      msg.classList.remove("is-visible");
      msg.classList.add("is-hiding");
      contactCopyClearTimer = window.setTimeout(() => {
        clearContactCopyMsg(msg);
        if (activeContactCopyMsg === msg) activeContactCopyMsg = null;
      }, 480);
    }, 1200);
  };

  const copyToClipboard = async (value) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const input = document.createElement("textarea");
    input.value = value;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  };

  copyButtons.forEach((button) => {
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      try {
        await copyToClipboard(button.dataset.copyValue || "");
        button.classList.add("is-copied");
        showCopyMessage(button, getCopyText("copied") || "Copied");
        window.clearTimeout(copiedClassTimers.get(button));
        copiedClassTimers.set(
          button,
          window.setTimeout(() => button.classList.remove("is-copied"), 900)
        );
      } catch {
        showCopyMessage(button, getCopyText("copyFailed") || "Copy failed");
      }
    });
  });

  /* ---------- Scroll geometry ----------
     Reading scrollY or getBoundingClientRect in scroll handlers forces a full style + layout pass
     whenever anything is animating. Lenis already tracks the position, and page offsets only
     change when the document resizes, so they are measured once and cached. */
  const getScrollY = () => (window.__lenis ? window.__lenis.scroll : window.scrollY);
  const geoTracked = new Set();
  const geo = new Map();
  const view = { h: window.innerHeight, docH: 0, navH: 72 };
  let geoDirty = true;
  const refreshGeometry = () => {
    const y = window.scrollY;
    geoTracked.forEach((el) => {
      const r = el.getBoundingClientRect();
      geo.set(el, { top: r.top + y, height: r.height });
    });
    view.h = window.innerHeight || document.documentElement.clientHeight;
    view.docH = document.documentElement.scrollHeight;
    view.navH = nav ? nav.offsetHeight : 72;
    geoDirty = false;
  };
  const docBox = (el) => {
    if (geoDirty) refreshGeometry();
    return geo.get(el) || { top: 0, height: 0 };
  };
  const trackGeometry = (el) => {
    if (!el) return;
    geoTracked.add(el);
    geoDirty = true;
  };
  const invalidateGeometry = () => { geoDirty = true; };
  window.addEventListener("resize", invalidateGeometry, { passive: true });
  window.addEventListener("load", invalidateGeometry);
  document.addEventListener("languagechange", invalidateGeometry);
  if ("ResizeObserver" in window) new ResizeObserver(invalidateGeometry).observe(document.body);

  /* Decorative CSS loops pause while the page is scrolling, so each frame only restyles what scroll moves. */
  let scrollingTimer = 0;
  window.addEventListener("scroll", () => {
    if (!scrollingTimer) document.documentElement.classList.add("is-scrolling");
    window.clearTimeout(scrollingTimer);
    scrollingTimer = window.setTimeout(() => {
      scrollingTimer = 0;
      document.documentElement.classList.remove("is-scrolling");
    }, 180);
  }, { passive: true });

  /* ---------- Scroll progress bar ---------- */
  const progress = document.getElementById("scrollProgress");
  let progressShown = "";
  const updateProgress = () => {
    let p;
    if (window.__lenis) p = window.__lenis.progress;
    else {
      if (geoDirty) refreshGeometry();
      const max = view.docH - view.h;
      p = max > 0 ? getScrollY() / max : 0;
    }
    const ratio = Math.min(1, Math.max(0, p || 0)).toFixed(4);
    if (!progress || ratio === progressShown) return;
    progressShown = ratio;
    progress.style.transform = `scaleX(${ratio})`;
  };

  /* ---------- Scroll hint: landing page only ----------
     Shown only at the top of the hero; click scrolls to selected work.
     Back to top is handled by the footer link. */
  const scrollHint = document.getElementById("scrollHint");
  const TOP_BAND = 120;

  let hintHidden = null;
  const updateScrollHint = () => {
    if (!scrollHint) return;
    const hidden = getScrollY() > TOP_BAND;
    if (hidden === hintHidden) return;
    hintHidden = hidden;
    scrollHint.classList.toggle("is-hidden", hidden);
  };

  /* ---------- Active nav link (scroll spy) ---------- */
  const navSpyItems = Array.from(document.querySelectorAll(".nav__link[href^='#']"))
    .map((link) => {
      const id = link.getAttribute("href").slice(1);
      const section = document.getElementById(id);
      return section ? { link, section } : null;
    })
    .filter(Boolean);
  navSpyItems.forEach((item) => trackGeometry(item.section));

  const updateActiveNav = () => {
    if (!navSpyItems.length) return;
    if (geoDirty) refreshGeometry();
    const vh = view.h;
    const probe = view.navH + Math.min(96, vh * 0.12);
    const scrollY = getScrollY();

    let active = null;
    for (const item of navSpyItems) {
      const top = docBox(item.section).top - scrollY;
      if (top <= probe) active = item;
    }

    if (scrollY + vh >= view.docH - 80) active = null;
    navSpyItems.forEach((item) => {
      item.link.classList.toggle("is-active", item === active);
    });
  };
  window.__updateActiveNav = updateActiveNav;

  const setActiveNavById = (id) => {
    if (!id) return;
    navSpyItems.forEach((item) => {
      item.link.classList.toggle("is-active", item.section.id === id);
    });
  };

  /* ---------- Hero parallax (lightweight, scroll-only) ---------- */
  const heroInner = document.querySelector(".hero__inner");
  const updateHeroParallax = () => {
    if (!heroInner || prefersReduced || cinematicScroll) return;
    const y = window.scrollY || document.documentElement.scrollTop;
    const vh = window.innerHeight;
    if (y > vh) {
      heroInner.style.transform = "";
      heroInner.style.opacity = "";
      return;
    }
    heroInner.style.transform = `translate3d(0, ${y * 0.12}px, 0)`;
    heroInner.style.opacity = String(Math.max(0.35, 1 - (y / vh) * 0.75));
  };

  /* rAF-throttled scroll handler. Layout reads run before style writes so a frame never forces a sync recalc. */
  let ticking = false;
  const onScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        updateScrollHint();
        updateActiveNav();
        updateHeroParallax();
        updateProgress();
        ticking = false;
      });
      ticking = true;
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    updateScrollHint();
    updateActiveNav();
    updateHeroParallax();
  }, { passive: true });
  /* Lenis drives scroll without reliable native scroll events. It is not created on touch-only screens. */
  let lenisBindTries = 0;
  const bindLenisScroll = () => {
    if (!window.__lenis) {
      if (++lenisBindTries < 25) window.setTimeout(bindLenisScroll, 120);
      return;
    }
    window.__lenis.on("scroll", onScroll);
  };
  bindLenisScroll();
  window.addEventListener("cinematic-scroll-end", () => {
    updateActiveNav();
    updateScrollHint();
    updateProgress();
  });
  updateProgress();
  updateScrollHint();
  updateActiveNav();
  updateHeroParallax();

  /* ---------- Hero product-launch entrance ---------- */
  const heroLaunch = document.getElementById("heroLaunch");

  const whenFontsReady = (callback) => {
    if (!document.fonts || !document.fonts.ready) {
      callback();
      return;
    }
    document.fonts.ready.then(callback);
  };

  const initHeroLaunch = () => {
    const finishLaunch = () => {
      document.documentElement.classList.remove("hero-launch-active");
      nav?.classList.add("is-launched");
      heroLaunch?.classList.add("is-playing");
    };

    if (prefersReduced || !heroLaunch) {
      finishLaunch();
      return;
    }

    requestAnimationFrame(() => {
      nav?.classList.add("is-launched");
      window.setTimeout(() => heroLaunch.classList.add("is-playing"), 100);
      window.setTimeout(() => document.documentElement.classList.remove("hero-launch-active"), 2200);
    });
  };

  const startHeroAfterIntro = () => {
    const pending =
      document.documentElement.classList.contains("site-intro-pending") ||
      document.documentElement.classList.contains("site-intro-active");
    if (!pending) {
      initHeroLaunch();
      return;
    }
    window.addEventListener("site-intro:done", initHeroLaunch, { once: true });
  };

  whenFontsReady(startHeroAfterIntro);

  /* ---------- Smooth anchor scroll (nav offset) ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const target = document.querySelector(hash);
      if (!target) return;
      e.preventDefault();
      const id = hash.slice(1);
      setActiveNavById(id);
      const navH = nav ? nav.offsetHeight : 72;
      const scrollY = window.__lenis ? window.__lenis.scroll : (window.scrollY || document.documentElement.scrollTop);
      const top = Math.max(0, target.getBoundingClientRect().top + scrollY - navH + 1);
      if (window.__cinematicScrollTo) {
        window.__cinematicScrollTo(top, {
          immediate: prefersReduced,
          onComplete: () => {
            setActiveNavById(id);
            updateActiveNav();
          },
        });
      } else {
        window.scrollTo({ top, behavior: prefersReduced ? "auto" : "smooth" });
        window.setTimeout(() => {
          setActiveNavById(id);
          updateActiveNav();
        }, prefersReduced ? 0 : 450);
      }
      history.replaceState(null, "", hash);
    });
  });

  /* ---------- Card spotlight + tilt (.lift) ---------- */
  if (!prefersReduced && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".lift").forEach((card) => {
      const tiltDisabled =
        card.classList.contains("timeline__card") || card.classList.contains("contact");

      let rafId = null;
      const paintSpot = (clientX, clientY) => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.min(Math.max(clientX - rect.left, 0), rect.width);
        const y = Math.min(Math.max(clientY - rect.top, 0), rect.height);
        card.style.setProperty("--spot-x", (x / rect.width) * 100 + "%");
        card.style.setProperty("--spot-y", (y / rect.height) * 100 + "%");
        if (!tiltDisabled) {
          const maxTilt = 5;
          card.style.setProperty("--lift-ry", ((x / rect.width - 0.5) * maxTilt * 2).toFixed(2) + "deg");
          card.style.setProperty("--lift-rx", ((0.5 - y / rect.height) * maxTilt * 2).toFixed(2) + "deg");
        }
        card.classList.add("is-lit");
      };
      const onMove = (e) => {
        if (rafId || (e.type === "pointermove" && window.__pointerStill)) return;
        rafId = requestAnimationFrame(() => {
          paintSpot(e.clientX, e.clientY);
          rafId = null;
        });
      };
      const onLeave = () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        card.classList.remove("is-lit");
        card.style.removeProperty("--lift-rx");
        card.style.removeProperty("--lift-ry");
        card.style.removeProperty("--spot-x");
        card.style.removeProperty("--spot-y");
      };
      card.addEventListener("pointerenter", onMove, { passive: true });
      card.addEventListener("pointermove", onMove, { passive: true });
      card.addEventListener("pointerleave", onLeave);
    });
  }

  /* ---------- Reveal on scroll (skip hero, handled on load) ---------- */
  const revealEls = Array.from(document.querySelectorAll(".reveal"))
    .filter((el) => !el.closest(".hero"));

  const settleReveal = (el) => {
    if (!el) return;
    const finish = () => {
      el.classList.add("is-settled");
      el.removeEventListener("transitionend", onEnd);
    };
    const onEnd = (event) => {
      if (event.target !== el) return;
      if (event.propertyName !== "opacity" && event.propertyName !== "transform" && event.propertyName !== "filter") return;
      finish();
    };
    el.addEventListener("transitionend", onEnd);
    window.setTimeout(finish, 1100);
  };

  const timeline = document.querySelector(".timeline");
  const timelineItems = Array.from(document.querySelectorAll(".timeline__item.reveal"));

  const updateTimelineLine = (item) => {
    if (!timeline || !timelineItems.length) return;
    const index = timelineItems.indexOf(item);
    if (index < 0) return;
    const progress = (index + 1) / timelineItems.length;
    timeline.style.setProperty("--line-progress", String(progress));
  };

  if (prefersReduced || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
    const timeline = document.querySelector(".timeline");
    if (timeline) timeline.style.setProperty("--line-progress", "1");
  } else if (cinematicScroll) {
    /* scroll-cinematic.js owns entrance choreography */
  } else {
    const revealObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const delay = parseInt(el.dataset.revealDelay || "0", 10) * 90;
        setTimeout(() => {
          el.classList.add("is-visible");
          settleReveal(el);
          if (el.classList.contains("timeline__item")) updateTimelineLine(el);
        }, delay);
        obs.unobserve(el);
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ---------- Experience timeline tracing beam ---------- */
  const timelineWrap = document.querySelector(".timeline-wrap");
  const timelineFill = document.querySelector("[data-timeline-fill]");
  const timelineGlow = document.querySelector("[data-timeline-glow]");
  const timelineList = document.querySelector("[data-timeline]");

  const timelineTrack = timelineFill?.parentElement;
  trackGeometry(timelineList);
  let timelineTrackH = 0;
  let timelineShown = "";
  let timelineInView = true;

  const updateTimelineBeam = () => {
    if (!timelineWrap || !timelineFill || !timelineList) return;
    const box = docBox(timelineList);
    const rect = { top: box.top - getScrollY(), height: box.height };
    if (!timelineTrackH && timelineTrack) timelineTrackH = timelineTrack.offsetHeight;
    const vh = view.h || 1;
    const start = vh * 0.72;
    const end = vh * 0.28;
    const raw = (start - rect.top) / (start - end + rect.height);
    const progress = Math.max(0, Math.min(1, raw)).toFixed(4);
    if (progress === timelineShown) return;
    timelineShown = progress;
    timelineFill.style.transform = `scaleY(${progress})`;
    timelineWrap.classList.toggle("is-tracing", progress > 0.02 && progress < 0.995);
    if (timelineGlow) timelineGlow.style.transform = `translate3d(0, ${(progress * timelineTrackH).toFixed(1)}px, 0)`;
  };

  let timelineRaf = null;
  const onTimelineScroll = () => {
    if (timelineRaf || !timelineInView) return;
    timelineRaf = requestAnimationFrame(() => {
      updateTimelineBeam();
      timelineRaf = null;
    });
  };
  if (timelineWrap && timelineFill) {
    window.addEventListener("scroll", onTimelineScroll, { passive: true });
    window.addEventListener("resize", () => {
      timelineTrackH = 0;
      timelineShown = "";
      onTimelineScroll();
    });
    window.addEventListener("load", () => {
      timelineTrackH = 0;
      timelineShown = "";
      updateTimelineBeam();
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        timelineInView = entry.isIntersecting;
        updateTimelineBeam();
      }, { rootMargin: "25% 0px 25% 0px" }).observe(timelineWrap);
    }
    updateTimelineBeam();
  }

})();
