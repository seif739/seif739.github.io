/* =========================================================
   Seif Al Qutob · Portfolio interactions
   Vanilla JS, no dependencies. Each feature is isolated so
   it's easy to extend or remove.
   ========================================================= */

(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cinematicScroll = !prefersReduced;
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
      window.scrollTo(0, scrollLockY);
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

    navLinks.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  }

  /* ---------- Copy contact actions ---------- */
  const copyButtons = document.querySelectorAll("[data-copy-value]");
  const copiedClassTimers = new WeakMap();
  let profileCopyHideTimer = null;
  let profileCopyClearTimer = null;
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
    const profileToast = document.getElementById("profileCopyToast");
    if (button.closest(".profile-modal") && profileToast) {
      window.clearTimeout(profileCopyHideTimer);
      window.clearTimeout(profileCopyClearTimer);
      profileToast.classList.remove("is-hiding");
      profileToast.textContent = text;
      requestAnimationFrame(() => profileToast.classList.add("is-visible"));
      profileCopyHideTimer = window.setTimeout(() => {
        profileToast.classList.remove("is-visible");
        profileCopyClearTimer = window.setTimeout(() => {
          profileToast.textContent = "";
        }, 280);
      }, 1200);
      return;
    }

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
     Shown only at the top of the hero; click scrolls to About.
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
  const aboutSection = document.getElementById("about");
  navSpyItems.forEach((item) => trackGeometry(item.section));
  trackGeometry(aboutSection);

  const updateActiveNav = () => {
    if (!navSpyItems.length) return;
    if (geoDirty) refreshGeometry();
    const vh = view.h;
    const probe = view.navH + Math.min(96, vh * 0.12);
    const scrollY = getScrollY();

    /* Still in the hero: no section link should claim active */
    const aboutTop = aboutSection ? docBox(aboutSection).top - scrollY : Number.POSITIVE_INFINITY;
    if (scrollY < vh * 0.35 && aboutTop > probe + 8) {
      navSpyItems.forEach((item) => item.link.classList.remove("is-active"));
      return;
    }

    let active = null;
    for (const item of navSpyItems) {
      const top = docBox(item.section).top - scrollY;
      if (top <= probe) active = item;
    }

    const last = navSpyItems[navSpyItems.length - 1];
    const lastTop = docBox(last.section).top - scrollY;
    const nearBottom = scrollY + vh >= view.docH - 80;
    if (nearBottom || lastTop <= vh * 0.42) {
      active = last;
    }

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
  let updateSkillsInView = () => {};
  const onScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        updateScrollHint();
        if (!("IntersectionObserver" in window)) updateSkillsInView();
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

  /* ---------- Skills carousel (horizontal loop + chip navigation) ---------- */
  const skillsCarousel = document.getElementById("skillsCarousel");
  const skillsTrack = document.getElementById("skillsTrack");
  const skillsFilter = document.querySelector(".skills-filter");
  const skillsSection = document.getElementById("skills");
  let skillsLoopWidth = 0;
  let skillsAutoScroll = !prefersReduced;
  let skillsUserPaused = false;
  let skillsInView = false;
  let skillsChipLocked = false;
  let skillsActiveGroup = "";
  let skillsHovering = false;
  let skillsTouching = false;
  let skillsPageScrolling = false;
  let skillsHighlightTimer = null;
  let skillsNormalizing = false;
  let skillsChipSyncRaf = 0;
  let skillsMeterP = 0;
  let skillsMeterWrapping = false;
  /* Auto-scroll position kept in JS so the tick never reads scrollLeft (a forced layout). */
  let skillsPos = -1;
  const SKILLS_SCROLL_SPEED = 2.15;
  const SKILLS_HOVER_PAUSE_MS = 220;
  const SKILLS_RESUME_MS = 450;
  const SKILLS_PAGE_SCROLL_GUARD_MS = 280;
  const SKILLS_WHEEL_MIN_DELTA = 8;
  const SKILLS_THUMB_PCT = 0.28;
  const skillsChipIndicator = skillsFilter?.querySelector(".skills-filter__indicator");
  const skillsMeter = document.getElementById("skillsMeter");
  const skillsThumb = skillsMeter?.querySelector("[data-skills-thumb]");
  const skillsThumbGhost = skillsMeter?.querySelector("[data-skills-thumb-ghost]");

  const getOriginalSkillCards = () =>
    Array.from(skillsTrack?.querySelectorAll('.skill-card[data-skill-group]:not([aria-hidden="true"])') || []);

  const getSkillsMaxScroll = () => {
    if (!skillsCarousel) return 0;
    return Math.max(0, skillsCarousel.scrollWidth - skillsCarousel.clientWidth);
  };

  const getSkillsLoopProgress = () => {
    if (!skillsCarousel || !skillsLoopWidth) return 0;
    const raw = ((skillsCarousel.scrollLeft % skillsLoopWidth) + skillsLoopWidth) % skillsLoopWidth;
    return raw / skillsLoopWidth;
  };

  /* Track width is cached; reading clientWidth every auto-scroll frame forced a layout per frame. */
  const skillsMeterTrack = skillsMeter?.querySelector(".skills-meter__track");
  let skillsTrackW = -1;
  let skillsMeterValue = -1;
  const measureSkillsMeterTrack = () => {
    if (!skillsMeterTrack || !skillsMeter) return;
    skillsTrackW = skillsMeterTrack.clientWidth;
    const thumbW = skillsTrackW * SKILLS_THUMB_PCT;
    skillsMeter.style.setProperty("--skills-travel", `${Math.max(0, skillsTrackW - thumbW)}px`);
    skillsMeter.style.setProperty("--skills-thumb-w", `${thumbW}px`);
    if (skillsThumb) skillsThumb.style.width = `${SKILLS_THUMB_PCT * 100}%`;
  };
  if (skillsMeterTrack && "ResizeObserver" in window) {
    new ResizeObserver(measureSkillsMeterTrack).observe(skillsMeterTrack);
  }

  const setSkillsMeterValue = (p) => {
    const v = Math.round(p * 100);
    if (!skillsMeter || v === skillsMeterValue) return;
    skillsMeterValue = v;
    skillsMeter.setAttribute("aria-valuenow", String(v));
  };

  const placeSkillsThumb = (el, p) => {
    if (!el || !skillsMeterTrack) return;
    if (skillsTrackW < 0) measureSkillsMeterTrack();
    const travel = Math.max(0, skillsTrackW - skillsTrackW * SKILLS_THUMB_PCT);
    el.style.transform = `translate3d(${(p * travel).toFixed(1)}px, 0, 0)`;
  };

  const playSkillsMeterWrap = (fromP, toP) => {
    if (!skillsMeter || !skillsThumb || !skillsThumbGhost || skillsMeterWrapping || prefersReduced) {
      skillsMeterP = toP;
      placeSkillsThumb(skillsThumb, toP);
      if (skillsThumbGhost) skillsThumbGhost.style.opacity = "0";
      return;
    }
    if (!skillsMeterTrack) return;
    if (skillsTrackW < 0) measureSkillsMeterTrack();
    const thumbW = skillsTrackW * SKILLS_THUMB_PCT;
    const travel = Math.max(0, skillsTrackW - thumbW);

    skillsMeterWrapping = true;
    skillsMeter.style.setProperty("--skills-ghost-x", `${toP * travel}px`);

    /* Start exit near the right edge; ghost waits just off the left */
    placeSkillsThumb(skillsThumb, Math.max(fromP, 0.88));
    skillsThumb.style.opacity = "1";
    skillsThumbGhost.style.width = `${SKILLS_THUMB_PCT * 100}%`;
    skillsThumbGhost.style.transform = `translate3d(${-thumbW}px, 0, 0)`;
    skillsThumbGhost.style.opacity = "1";

    skillsMeter.classList.remove("is-wrapping");
    void skillsMeter.offsetWidth;
    skillsMeter.classList.add("is-wrapping");

    window.clearTimeout(playSkillsMeterWrap.timer);
    playSkillsMeterWrap.timer = window.setTimeout(() => {
      skillsMeter.classList.remove("is-wrapping");
      skillsMeterP = toP;
      placeSkillsThumb(skillsThumb, toP);
      skillsThumb.style.opacity = "1";
      skillsThumbGhost.style.opacity = "0";
      skillsThumbGhost.style.transform = skillsThumb.style.transform;
      skillsMeterWrapping = false;
      setSkillsMeterValue(toP);
    }, 560);
  };

  const updateSkillsMeter = () => {
    if (!skillsThumb || skillsMeterWrapping) return;
    const p = getSkillsLoopProgress();
    /* Seam: progress leaped from near-end back to near-start while moving forward */
    if (skillsMeterP > 0.72 && p < 0.28) {
      playSkillsMeterWrap(skillsMeterP, p);
      return;
    }
    skillsMeterP = p;
    placeSkillsThumb(skillsThumb, p);
    if (skillsThumbGhost && skillsThumbGhost.style.opacity !== "0") skillsThumbGhost.style.opacity = "0";
    setSkillsMeterValue(p);
  };

  const progressFromMeterPointer = (clientX) => {
    if (!skillsMeter) return 0;
    const track = skillsMeter.querySelector(".skills-meter__track");
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const thumbW = rect.width * SKILLS_THUMB_PCT;
    const travel = Math.max(1, rect.width - thumbW);
    const x = clientX - rect.left - thumbW / 2;
    return Math.min(1, Math.max(0, x / travel));
  };

  const scrollSkillsToProgress = (p) => {
    if (!skillsCarousel || !skillsLoopWidth) return;
    const clamped = Math.min(1, Math.max(0, p));
    const maxScroll = getSkillsMaxScroll();
    const target = Math.min(skillsLoopWidth + clamped * skillsLoopWidth, maxScroll);
    skillsNormalizing = true;
    skillsCarousel.scrollLeft = target;
    skillsNormalizing = false;
    skillsMeterP = clamped;
    placeSkillsThumb(skillsThumb, clamped);
    setSkillsMeterValue(clamped);
    syncSkillChipToScroll();
  };

  let skillsMeterDragging = false;

  const bindSkillsMeterControls = () => {
    if (!skillsMeter || !skillsCarousel) return;

    const onPointerMove = (event) => {
      if (!skillsMeterDragging) return;
      scrollSkillsToProgress(progressFromMeterPointer(event.clientX));
    };

    const endDrag = () => {
      if (!skillsMeterDragging) return;
      skillsMeterDragging = false;
      skillsMeter.classList.remove("is-dragging");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      scheduleSkillsResume();
    };

    skillsMeter.addEventListener("pointerdown", (event) => {
      if (event.button != null && event.button !== 0) return;
      event.preventDefault();
      pauseSkillsAuto();
      skillsMeterDragging = true;
      skillsMeter.classList.add("is-dragging");
      scrollSkillsToProgress(progressFromMeterPointer(event.clientX));
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", endDrag);
      window.addEventListener("pointercancel", endDrag);
    });

    skillsMeter.addEventListener("keydown", (event) => {
      if (!skillsLoopWidth) return;
      let next = skillsMeterP;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next += 0.08;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next -= 0.08;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = 1;
      else return;
      event.preventDefault();
      pauseSkillsAuto();
      scrollSkillsToProgress(next);
      scheduleSkillsResume();
    });
  };

  const normalizeSkillsScroll = () => {
    if (!skillsCarousel || !skillsLoopWidth || skillsNormalizing) return;
    /* Skip while smooth-scrolling so chip jumps aren't interrupted mid-tween */
    if (skillsCarousel.classList.contains("is-smooth-scroll")) return;

    const sl = skillsCarousel.scrollLeft;
    const maxScroll = getSkillsMaxScroll();
    /* Need enough range to park in the middle copy without clamp oscillation */
    if (maxScroll < skillsLoopWidth * 2) return;

    let next = sl;
    if (sl < skillsLoopWidth) {
      next = sl + skillsLoopWidth;
    } else if (sl >= skillsLoopWidth * 2) {
      next = sl - skillsLoopWidth;
    }

    if (next < 0 || next > maxScroll || Math.abs(next - sl) < 0.5) return;

    skillsNormalizing = true;
    skillsCarousel.scrollLeft = next;
    skillsNormalizing = false;
    if (skillsPos >= 0) skillsPos += next - sl;
    updateSkillsMeter();
  };

  const measureSkillsLoop = () => {
    if (!skillsTrack) return;
    const cards = Array.from(skillsTrack.querySelectorAll(".skill-card[data-skill-group]"));
    if (cards.length >= 3 && cards.length % 3 === 0) {
      const setSize = cards.length / 3;
      const width = cards[setSize].offsetLeft - cards[0].offsetLeft;
      if (width > 0) {
        skillsLoopWidth = width;
        return;
      }
    }
    const fallback = skillsTrack.scrollWidth / 3;
    skillsLoopWidth = fallback > 0 ? fallback : 0;
  };

  const cloneSkillsForLoop = () => {
    if (!skillsTrack) return;
    const originals = getOriginalSkillCards();
    /* Two duplicate sets → three total, enabling bidirectional infinite scroll */
    for (let copy = 0; copy < 2; copy += 1) {
      originals.forEach((card) => {
        const clone = card.cloneNode(true);
        clone.classList.remove("reveal", "is-visible", "is-targeted", "lift");
        clone.removeAttribute("data-reveal-delay");
        clone.setAttribute("aria-hidden", "true");
        clone.classList.add("skill-card--clone");
        clone.querySelectorAll(".tag-list li").forEach((tag) => {
          tag.classList.add("is-visible");
        });
        skillsTrack.appendChild(clone);
      });
    }
    measureSkillsLoop();
  };

  updateSkillsInView = () => {
    if (!skillsSection) {
      skillsInView = true;
      ensureSkillsTick();
      return;
    }
    const rect = skillsSection.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const next = rect.bottom > vh * 0.12 && rect.top < vh * 0.88;
    skillsInView = next;
    if (skillsInView) ensureSkillsTick();
  };

  const revealCarouselSkillCards = () => {
    getOriginalSkillCards().forEach((card) => {
      card.classList.add("is-visible");
      card.querySelectorAll(".tag-list li").forEach((tag) => tag.classList.add("is-visible"));
    });
  };

  const getCenteredSkillCard = () => {
    if (!skillsCarousel || !skillsTrack) return null;
    const view = skillsCarousel.getBoundingClientRect();
    const viewCenter = view.left + view.width / 2;
    const cards = [...skillsTrack.querySelectorAll(".skill-card[data-skill-group]")];
    return cards.reduce((best, card) => {
      const box = card.getBoundingClientRect();
      const cardCenter = box.left + box.width / 2;
      const dist = Math.abs(cardCenter - viewCenter);
      return !best || dist < best.dist ? { card, dist } : best;
    }, null)?.card || null;
  };

  const positionSkillChipIndicator = (activeBtn) => {
    if (!skillsChipIndicator || !activeBtn || !skillsFilter) return;
    /* offset* is local to the positioned filter · avoids getBoundingClientRect / ancestor-transform drift */
    const x = activeBtn.offsetLeft;
    const y = activeBtn.offsetTop;
    const w = activeBtn.offsetWidth;
    const h = activeBtn.offsetHeight;
    skillsChipIndicator.style.left = `${x}px`;
    skillsChipIndicator.style.top = `${y}px`;
    skillsChipIndicator.style.width = `${w}px`;
    skillsChipIndicator.style.height = `${h}px`;
    skillsChipIndicator.style.transform = "none";
    skillsFilter.classList.add("is-ready");
  };

  const setActiveSkillChip = (group, { fromUser = false, force = false } = {}) => {
    if (!skillsFilter || !group) return;
    if (skillsChipLocked && !fromUser) return;

    const activeBtn = skillsFilter.querySelector(`.skills-filter__btn[data-filter="${group}"]`);
    if (!activeBtn) return;

    if (!force && group === skillsActiveGroup) return;

    skillsActiveGroup = group;
    skillsFilter.querySelectorAll(".skills-filter__btn").forEach((btn) => {
      const active = btn === activeBtn;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    requestAnimationFrame(() => positionSkillChipIndicator(activeBtn));
  };

  const syncSkillChipToScroll = () => {
    if (skillsChipLocked) return;
    const centered = getCenteredSkillCard();
    const group = centered?.dataset.skillGroup;
    if (group) setActiveSkillChip(group);
  };

  const scheduleSkillsResume = () => {
    if (skillsHovering) return;
    window.clearTimeout(pauseSkillsAuto.resumeTimer);
    pauseSkillsAuto.resumeTimer = window.setTimeout(() => {
      skillsUserPaused = false;
      ensureSkillsTick();
    }, SKILLS_RESUME_MS);
  };

  const scheduleSkillsHoverPause = () => {
    if (skillsPageScrolling) return;
    window.clearTimeout(pauseSkillsAuto.hoverPauseTimer);
    pauseSkillsAuto.hoverPauseTimer = window.setTimeout(() => {
      if (!skillsPageScrolling && (skillsHovering || skillsTouching)) pauseSkillsAuto();
    }, SKILLS_HOVER_PAUSE_MS);
  };

  const cancelSkillsHoverPause = () => {
    window.clearTimeout(pauseSkillsAuto.hoverPauseTimer);
  };

  const markSkillsPageScrolling = () => {
    skillsPageScrolling = true;
    cancelSkillsHoverPause();
    if (skillsHovering) scheduleSkillsResume();
    window.clearTimeout(markSkillsPageScrolling.timer);
    markSkillsPageScrolling.timer = window.setTimeout(() => {
      skillsPageScrolling = false;
    }, SKILLS_PAGE_SCROLL_GUARD_MS);
  };

  const pauseSkillsAuto = () => {
    skillsUserPaused = true;
    window.clearTimeout(pauseSkillsAuto.resumeTimer);
  };

  const smoothScrollSkillsTo = (left) => {
    if (!skillsCarousel) return;
    skillsCarousel.classList.add("is-smooth-scroll");
    skillsCarousel.scrollTo({ left, behavior: prefersReduced ? "auto" : "smooth" });
    window.setTimeout(() => {
      skillsCarousel.classList.remove("is-smooth-scroll");
      normalizeSkillsScroll();
      updateSkillsMeter();
    }, 600);
  };

  const isSkillCardVisible = (card) => {
    if (!skillsCarousel || !card) return false;
    const view = skillsCarousel.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const margin = 16;
    return box.left >= view.left + margin && box.right <= view.right - margin;
  };

  const highlightSkillCard = (card) => {
    if (!card) return;
    skillsTrack?.querySelectorAll(".skill-card.is-targeted").forEach((el) => el.classList.remove("is-targeted"));
    card.classList.add("is-targeted");
    window.clearTimeout(skillsHighlightTimer);
    skillsHighlightTimer = window.setTimeout(() => card.classList.remove("is-targeted"), 1400);
  };

  const scrollToSkillGroup = (group, { fromUser = true } = {}) => {
    if (!skillsCarousel || !skillsTrack) return;

    if (fromUser) {
      skillsChipLocked = true;
      window.clearTimeout(scrollToSkillGroup.unlockTimer);
      scrollToSkillGroup.unlockTimer = window.setTimeout(() => {
        skillsChipLocked = false;
      }, 700);
      pauseSkillsAuto();
      scheduleSkillsResume();
      setActiveSkillChip(group, { fromUser: true, force: true });
    }

    const matches = [...skillsTrack.querySelectorAll(`.skill-card[data-skill-group="${group}"]`)];
    if (!matches.length) return;

    /* Prefer the middle copy so chip navigation stays inside the wrap window */
    const middleMatches = matches.filter((card) => {
      const left = card.offsetLeft;
      return left >= skillsLoopWidth && left < skillsLoopWidth * 2;
    });
    const pool = middleMatches.length ? middleMatches : matches;

    const view = skillsCarousel.getBoundingClientRect();
    const viewCenter = view.left + view.width / 2;
    const target = pool.reduce((best, card) => {
      const box = card.getBoundingClientRect();
      const center = box.left + box.width / 2;
      const dist = Math.abs(center - viewCenter);
      return !best || dist < best.dist ? { card, dist } : best;
    }, null)?.card;

    if (!target) return;

    if (!isSkillCardVisible(target)) {
      const box = target.getBoundingClientRect();
      const cardCenter = box.left + box.width / 2;
      const delta = cardCenter - viewCenter;
      smoothScrollSkillsTo(skillsCarousel.scrollLeft + delta);
    }

    highlightSkillCard(target);
  };

  /* Finding the centered card measures every card, so it runs a few times a second rather than every frame. */
  const SKILLS_CHIP_SYNC_MS = 180;
  let skillsChipSyncAt = 0;
  const onSkillsScroll = () => {
    if (skillsNormalizing) return;
    const sl = skillsCarousel.scrollLeft;
    if (skillsPos < 0 || Math.abs(sl - skillsPos) > 3) skillsPos = sl;
    normalizeSkillsScroll();
    updateSkillsMeter();
    if (skillsChipSyncRaf) return;
    const wait = Math.max(0, SKILLS_CHIP_SYNC_MS - (performance.now() - skillsChipSyncAt));
    skillsChipSyncRaf = window.setTimeout(() => {
      window.requestAnimationFrame(() => {
        skillsChipSyncRaf = 0;
        skillsChipSyncAt = performance.now();
        syncSkillChipToScroll();
      });
    }, wait);
  };

  let skillsTickRaf = 0;
  let skillsTickLast = 0;
  const ensureSkillsTick = () => {
    if (skillsTickRaf || prefersReduced) return;
    if (!skillsCarousel || !skillsAutoScroll || skillsUserPaused || !skillsInView || skillsLoopWidth <= 0) return;
    skillsTickLast = 0;
    skillsTickRaf = requestAnimationFrame(tickSkillsCarousel);
  };

  /* Speed is per 60 Hz frame; scaling by elapsed time keeps it steady on 120 Hz screens and through dropped frames. */
  const tickSkillsCarousel = (now) => {
    skillsTickRaf = 0;
    if (skillsCarousel && skillsAutoScroll && !skillsUserPaused && skillsInView && skillsLoopWidth > 0) {
      const frames = skillsTickLast ? Math.min((now - skillsTickLast) / (1000 / 60), 3) : 1;
      skillsTickLast = now;
      if (skillsPos < 0) skillsPos = skillsCarousel.scrollLeft;
      skillsPos += SKILLS_SCROLL_SPEED * frames;
      skillsCarousel.scrollLeft = skillsPos;
      skillsTickRaf = requestAnimationFrame(tickSkillsCarousel);
    }
  };

  if (skillsTrack && skillsCarousel) {
    const bootSkillsCarousel = () => {
      if (skillsTrack.dataset.cloned !== "true") {
        cloneSkillsForLoop();
        skillsTrack.dataset.cloned = "true";
      } else {
        measureSkillsLoop();
      }

      /* Start in the middle copy so left/right looping feels endless */
      if (skillsLoopWidth > 0) {
        const maxScroll = getSkillsMaxScroll();
        const startLeft = Math.min(skillsLoopWidth, maxScroll);
        skillsNormalizing = true;
        skillsCarousel.scrollLeft = startLeft;
        skillsNormalizing = false;
      }
      skillsMeterP = getSkillsLoopProgress();
      updateSkillsMeter();
      bindSkillsMeterControls();

      revealCarouselSkillCards();

      window.addEventListener("resize", () => {
        const prevLoop = skillsLoopWidth;
        const ratio = prevLoop
          ? (skillsCarousel.scrollLeft - prevLoop) / prevLoop
          : 0;
        measureSkillsLoop();
        if (skillsLoopWidth > 0) {
          const maxScroll = Math.max(0, skillsCarousel.scrollWidth - skillsCarousel.clientWidth);
          const target = skillsLoopWidth + ratio * skillsLoopWidth;
          skillsNormalizing = true;
          skillsCarousel.scrollLeft = Math.min(Math.max(0, target), maxScroll);
          skillsNormalizing = false;
          normalizeSkillsScroll();
        }
        const activeBtn = skillsFilter?.querySelector(".skills-filter__btn.is-active");
        if (activeBtn) positionSkillChipIndicator(activeBtn);
        syncSkillChipToScroll();
      }, { passive: true });

      window.addEventListener("wheel", markSkillsPageScrolling, { passive: true });
      window.addEventListener("touchmove", markSkillsPageScrolling, { passive: true });
      updateSkillsInView();

      skillsCarousel.addEventListener("scroll", onSkillsScroll, { passive: true });
      skillsCarousel.addEventListener("mouseenter", () => {
        skillsHovering = true;
        if (!skillsPageScrolling) scheduleSkillsHoverPause();
      });
      skillsCarousel.addEventListener("mouseleave", () => {
        skillsHovering = false;
        cancelSkillsHoverPause();
        scheduleSkillsResume();
      });
      skillsCarousel.addEventListener("wheel", (event) => {
        if (Math.abs(event.deltaX) < SKILLS_WHEEL_MIN_DELTA) return;
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
        pauseSkillsAuto();
        scheduleSkillsResume();
      }, { passive: true });
      skillsCarousel.addEventListener("pointerdown", pauseSkillsAuto);
      skillsCarousel.addEventListener("pointerup", scheduleSkillsResume);
      skillsCarousel.addEventListener("pointercancel", scheduleSkillsResume);
      skillsCarousel.addEventListener("touchstart", () => {
        skillsTouching = true;
        if (!skillsPageScrolling) scheduleSkillsHoverPause();
      }, { passive: true });
      skillsCarousel.addEventListener("touchend", () => {
        skillsTouching = false;
        cancelSkillsHoverPause();
        scheduleSkillsResume();
      }, { passive: true });
      skillsCarousel.addEventListener("touchcancel", () => {
        skillsTouching = false;
        cancelSkillsHoverPause();
        scheduleSkillsResume();
      }, { passive: true });

      document.addEventListener("languagechange", () => {
        window.requestAnimationFrame(() => {
          measureSkillsLoop();
          normalizeSkillsScroll();
          const activeBtn = skillsFilter?.querySelector(".skills-filter__btn.is-active");
          if (activeBtn) positionSkillChipIndicator(activeBtn);
        });
      });

      if (skillsSection && "IntersectionObserver" in window) {
        const skillsViewObserver = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            skillsInView = entry.isIntersecting;
            if (skillsInView) {
              revealCarouselSkillCards();
              syncSkillChipToScroll();
              ensureSkillsTick();
            }
          });
        }, { threshold: 0.12, rootMargin: "0px 0px 10% 0px" });
        skillsViewObserver.observe(skillsSection);
      } else {
        skillsInView = true;
      }

      syncSkillChipToScroll();
      const initialBtn = skillsFilter?.querySelector(".skills-filter__btn.is-active");
      if (initialBtn) positionSkillChipIndicator(initialBtn);
      ensureSkillsTick();
    };

    if (document.readyState === "complete") bootSkillsCarousel();
    else window.addEventListener("load", bootSkillsCarousel, { once: true });
  }

  if (skillsFilter && skillsTrack) {
    skillsFilter.addEventListener("click", (event) => {
      const button = event.target.closest(".skills-filter__btn");
      if (!button) return;
      scrollToSkillGroup(button.dataset.filter || "all", { fromUser: true });
    });
  }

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
      const top = target.getBoundingClientRect().top + scrollY - navH + 1;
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

  /* ---------- Section title typewriter (short headings only) ---------- */
  const TYPEWRITER_MAX = 48;
  const TYPEWRITER_MS = 22;

  const typewriterTitles = document.querySelectorAll(".section__title, .contact__title");

  const syncTypewriterText = (el) => {
    const text = el.textContent.trim() || el.dataset.typewriterText || "";
    if (text) el.dataset.typewriterText = text;
    return text;
  };

  const initTypewriterTitles = () => {
    typewriterTitles.forEach((el) => {
      syncTypewriterText(el);
      el.textContent = "";
      el.classList.add("typewriter-ready");
      el.classList.remove("is-typing", "is-typed");
      delete el.dataset.typewritten;
    });
  };

  const typewriteHeading = (el) => {
    if (!el || el.dataset.typewritten === "true") return;
    const text = syncTypewriterText(el);
    if (!text || text.length > TYPEWRITER_MAX) {
      el.textContent = text;
      el.dataset.typewritten = "true";
      el.classList.add("is-typed");
      return;
    }
    el.dataset.typewritten = "true";
    el.textContent = "";
    el.classList.add("is-typing");
    let i = 0;
    const tick = () => {
      if (i >= text.length) {
        el.classList.remove("is-typing");
        el.classList.add("is-typed");
        return;
      }
      el.textContent += text[i];
      i += 1;
      setTimeout(tick, prefersReduced ? 0 : TYPEWRITER_MS);
    };
    tick();
  };

  const startTypewriterForReveal = (el) => {
    if (el.classList.contains("section__head")) {
      typewriteHeading(el.querySelector(".section__title"));
    }
    if (el.classList.contains("contact")) {
      typewriteHeading(el.querySelector(".contact__title"));
    }
  };

  initTypewriterTitles();
  if (cinematicScroll) {
    /* Cinematic engine owns title reveals; keep stored text, restore visible labels */
    typewriterTitles.forEach((el) => {
      const text = el.dataset.typewriterText || "";
      el.textContent = text;
      el.classList.remove("typewriter-ready", "is-typing");
      el.classList.add("is-typed");
      el.dataset.typewritten = "true";
    });
  }

  document.addEventListener("languagechange", () => {
    typewriterTitles.forEach((el) => {
      const text = el.textContent.trim();
      if (text) el.dataset.typewriterText = text;
      const host = el.closest(".section__head, .contact");
      const isVisible = host && host.classList.contains("is-visible");
      el.textContent = "";
      el.classList.remove("is-typing", "is-typed");
      delete el.dataset.typewritten;
      if (isVisible) typewriteHeading(el);
    });
  });

  /* ---------- Reveal on scroll (skip hero, handled on load) ---------- */
  const aboutCard = document.querySelector(".about__card.reveal");
  const revealEls = Array.from(document.querySelectorAll(".reveal"))
    .filter((el) => !el.closest(".hero") && el !== aboutCard && !el.classList.contains("skill-card"));

  const staggerSkillTags = (card) => {
    card.querySelectorAll(".tag-list li").forEach((tag, i) => {
      setTimeout(() => tag.classList.add("is-visible"), 160 + i * 42);
    });
  };

  const revealSkillCard = (card, index) => {
    const inCarousel = Boolean(card.closest(".skills-carousel"));
    const colDelay = inCarousel ? 0 : (index % 3) * 55;
    setTimeout(() => {
      card.classList.add("is-visible");
      settleReveal(card);
      if (inCarousel) {
        card.querySelectorAll(".tag-list li").forEach((tag) => tag.classList.add("is-visible"));
      } else {
        staggerSkillTags(card);
      }
    }, colDelay);
  };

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
    if (aboutCard) aboutCard.classList.add("is-visible");
    document.querySelectorAll(".skill-card.reveal").forEach((card) => {
      card.classList.add("is-visible");
      card.querySelectorAll(".tag-list li").forEach((tag) => tag.classList.add("is-visible"));
    });
    const timeline = document.querySelector(".timeline");
    if (timeline) timeline.style.setProperty("--line-progress", "1");
    typewriterTitles.forEach((el) => {
      el.textContent = el.dataset.typewriterText || "";
      el.classList.add("is-typed");
      el.dataset.typewritten = "true";
    });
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
          startTypewriterForReveal(el);
          if (el.classList.contains("timeline__item")) updateTimelineLine(el);
        }, delay);
        obs.unobserve(el);
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach((el) => revealObserver.observe(el));

    const skillCards = Array.from(document.querySelectorAll(".skill-card.reveal:not([aria-hidden='true'])"));
    if (skillCards.length) {
      const skillObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const card = entry.target;
          const index = skillCards.indexOf(card);
          revealSkillCard(card, index >= 0 ? index : 0);
          obs.unobserve(card);
        });
      }, { threshold: 0.22, rootMargin: "0px 0px -2% 0px" });
      skillCards.forEach((card) => skillObserver.observe(card));
    }

    if (aboutCard) {
      const aboutCardObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          aboutCard.classList.add("is-visible");
          settleReveal(aboutCard);
          obs.unobserve(aboutCard);
        });
      }, { threshold: 0.08, rootMargin: "0px 0px 4% 0px" });
      aboutCardObserver.observe(aboutCard);
    }
  }

  /* ---------- Testimonial carousel ---------- */
  const carousel = document.getElementById("testimonialCarousel");
  if (carousel) {
    const frame = document.getElementById("testimonialFrame");
    const slides = Array.from(carousel.querySelectorAll(".testimonial-slide"));
    const dots = Array.from(carousel.querySelectorAll(".carousel-dot"));
    const prevBtn = carousel.querySelector(".carousel-btn--prev");
    const nextBtn = carousel.querySelector(".carousel-btn--next");
    const gsap = window.gsap;
    let index = 0;
    let timer = null;
    let transitioning = false;
    let sectionStarted = false;
    let slideTl = null;
    const INTERVAL = 5000;
    const INTRO_DELAY = 1000;
    const SLIDE_MS = prefersReduced ? 0 : 0.65;
    const testimonialsSection = document.getElementById("testimonials");

    const syncCarouselHeight = () => {
      if (!frame) return;
      const frameWidth = frame.clientWidth || 720;
      let maxText = 0;
      let maxFooter = 0;

      slides.forEach((slide) => {
        const text = slide.querySelector(".testimonial-slide__text");
        const footer = slide.querySelector(".testimonial-slide__footer");
        if (text) {
          const probe = text.cloneNode(true);
          probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;width:${frameWidth - 96}px;`;
          frame.appendChild(probe);
          maxText = Math.max(maxText, probe.offsetHeight);
          frame.removeChild(probe);
        }
        if (footer) {
          const probe = footer.cloneNode(true);
          probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:100%;";
          frame.appendChild(probe);
          maxFooter = Math.max(maxFooter, probe.offsetHeight);
          frame.removeChild(probe);
        }
      });

      const padY = 84; /* slide top + bottom padding + quote breathing room */
      const textH = Math.max(maxText, 140);
      const totalH = padY + textH + maxFooter + 22; /* room under quote before footer rule */

      frame.style.setProperty("--carousel-text-h", textH + "px");
      frame.style.setProperty("--carousel-h", totalH + "px");
    };

    const syncDots = (activeIndex) => {
      dots.forEach((dot, di) => {
        const active = di === activeIndex;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", String(active));
      });
    };

    const clearSlideMotion = (slide) => {
      if (!gsap || !slide) return;
      gsap.killTweensOf(slide);
      gsap.set(slide, { clearProps: "transform,opacity,visibility,x" });
    };

    const goToInstant = (nextIndex) => {
      nextIndex = (nextIndex + slides.length) % slides.length;
      transitioning = false;
      if (slideTl) {
        slideTl.kill();
        slideTl = null;
      }
      slides.forEach((slide, si) => {
        clearSlideMotion(slide);
        const active = si === nextIndex;
        slide.classList.toggle("is-active", active);
        slide.classList.remove("is-exiting");
        slide.setAttribute("aria-hidden", String(!active));
      });
      syncDots(nextIndex);
      index = nextIndex;
    };

    const goTo = (nextIndex, dir) => {
      nextIndex = (nextIndex + slides.length) % slides.length;
      if (nextIndex === index || transitioning) return;

      const outgoing = slides[index];
      const incoming = slides[nextIndex];
      const direction = dir === -1 || dir === 1 ? dir : nextIndex > index ? 1 : -1;

      if (prefersReduced || SLIDE_MS === 0 || !gsap) {
        slides.forEach((slide, si) => {
          clearSlideMotion(slide);
          const active = si === nextIndex;
          slide.classList.toggle("is-active", active);
          slide.classList.remove("is-exiting");
          slide.setAttribute("aria-hidden", String(!active));
        });
        index = nextIndex;
        syncDots(index);
        return;
      }

      transitioning = true;
      if (slideTl) slideTl.kill();

      const xOut = direction > 0 ? -48 : 48;
      const xIn = direction > 0 ? 56 : -56;

      incoming.classList.add("is-active");
      incoming.classList.remove("is-exiting");
      incoming.setAttribute("aria-hidden", "false");
      outgoing.classList.remove("is-active");
      outgoing.classList.add("is-exiting");
      outgoing.setAttribute("aria-hidden", "true");

      gsap.set(outgoing, { zIndex: 2, x: 0, autoAlpha: 1 });
      gsap.set(incoming, { zIndex: 3, x: xIn, autoAlpha: 0 });

      slideTl = gsap.timeline({
        defaults: { overwrite: "auto" },
        onComplete: () => {
          outgoing.classList.remove("is-exiting");
          clearSlideMotion(outgoing);
          clearSlideMotion(incoming);
          incoming.classList.add("is-active");
          outgoing.classList.remove("is-active");
          incoming.setAttribute("aria-hidden", "false");
          outgoing.setAttribute("aria-hidden", "true");
          index = nextIndex;
          transitioning = false;
          slideTl = null;
        },
      });

      slideTl
        .to(outgoing, { x: xOut, autoAlpha: 0, duration: SLIDE_MS, ease: "power2.inOut" }, 0)
        .to(incoming, { x: 0, autoAlpha: 1, duration: SLIDE_MS + 0.05, ease: "power3.out" }, 0.06);

      syncDots(nextIndex);
    };

    const next = () => goTo(index + 1, 1);
    const prev = () => goTo(index - 1, -1);

    const startAutoplay = () => {
      if (prefersReduced) return;
      if (timer) clearInterval(timer);
      timer = setInterval(next, INTERVAL);
    };
    const stopAutoplay = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    const beginSectionAutoplay = () => {
      if (sectionStarted || prefersReduced) return;
      sectionStarted = true;
      stopAutoplay();
      /* Start mid-set, then slide forward so autoplay is visible */
      goToInstant(1);
      setTimeout(() => {
        goTo(0, 1);
        startAutoplay();
      }, INTRO_DELAY);
    };

    const armAutoplay = () => { sectionStarted = true; };

    nextBtn?.addEventListener("click", () => { armAutoplay(); next(); startAutoplay(); });
    prevBtn?.addEventListener("click", () => { armAutoplay(); prev(); startAutoplay(); });
    dots.forEach((dot, i) => {
      dot.addEventListener("click", () => {
        armAutoplay();
        const dir = i === index ? 1 : i > index ? 1 : -1;
        goTo(i, dir);
        startAutoplay();
      });
    });

    carousel.addEventListener("mouseenter", stopAutoplay);
    carousel.addEventListener("mouseleave", () => {
      if (sectionStarted) startAutoplay();
    });
    carousel.addEventListener("focusin", stopAutoplay);
    carousel.addEventListener("focusout", (e) => {
      if (!carousel.contains(e.relatedTarget) && sectionStarted) startAutoplay();
    });

    syncCarouselHeight();
    window.addEventListener("resize", syncCarouselHeight, { passive: true });
    goToInstant(0);

    if (testimonialsSection && "IntersectionObserver" in window) {
      const testimonialObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) beginSectionAutoplay();
        });
      }, { threshold: 0.45 });
      testimonialObserver.observe(testimonialsSection);
    } else {
      beginSectionAutoplay();
    }
  }

  /* ---------- Profile modal ---------- */
  const brandOpen = document.getElementById("brandOpen");
  const profileModal = document.getElementById("profileModal");

  if (brandOpen && profileModal) {
    const panel = profileModal.querySelector(".profile-modal__panel");
    const closeEls = profileModal.querySelectorAll("[data-profile-close]");
    let lastFocus = null;
    let closing = false;
    let closeTimer = 0;

    brandOpen.classList.remove("is-hint-gone", "is-hint-leaving");

    const hideMeetMeHint = () => {
      if (brandOpen.classList.contains("is-hint-gone") || brandOpen.classList.contains("is-hint-leaving")) {
        return;
      }
      if (prefersReduced) {
        brandOpen.classList.add("is-hint-gone");
        return;
      }
      brandOpen.classList.add("is-hint-leaving");
      window.setTimeout(() => {
        brandOpen.classList.remove("is-hint-leaving");
        brandOpen.classList.add("is-hint-gone");
      }, 520);
    };

    const getFocusable = () =>
      [...panel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.hasAttribute("disabled") && el.getClientRects().length > 0);

    const lockPage = () => {
      document.documentElement.classList.add("profile-modal-open");
      document.body.classList.add("profile-modal-open");
    };

    const unlockPage = () => {
      document.documentElement.classList.remove("profile-modal-open");
      document.body.classList.remove("profile-modal-open");
    };

    const openModal = () => {
      if (profileModal.classList.contains("is-open") || closing) return;
      lastFocus = document.activeElement;
      profileModal.hidden = false;
      profileModal.classList.remove("is-closing", "is-open");
      void profileModal.offsetWidth;
      profileModal.classList.add("is-open");
      lockPage();
      brandOpen.setAttribute("aria-expanded", "true");
      brandOpen.classList.add("is-profile-active");
      hideMeetMeHint();
      requestAnimationFrame(() => {
        (panel.querySelector(".profile-modal__close") || panel).focus({ preventScroll: true });
      });
    };

    const finishClose = () => {
      profileModal.classList.remove("is-open", "is-closing");
      profileModal.hidden = true;
      unlockPage();
      brandOpen.setAttribute("aria-expanded", "false");
      brandOpen.classList.remove("is-profile-active");
      closing = false;
      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus({ preventScroll: true });
      }
    };

    const closeModal = (immediate = false, onDone) => {
      if (!profileModal.classList.contains("is-open") && !closing) return;
      if (closing && !immediate) return;
      window.clearTimeout(closeTimer);
      const done = () => {
        finishClose();
        if (typeof onDone === "function") onDone();
      };
      if (immediate || prefersReduced) {
        closing = true;
        done();
        return;
      }
      closing = true;
      profileModal.classList.add("is-closing");
      profileModal.classList.remove("is-open");
      closeTimer = window.setTimeout(done, 460);
    };

    brandOpen.setAttribute("aria-expanded", "false");
    brandOpen.addEventListener("click", openModal);

    closeEls.forEach((el) => {
      el.addEventListener("click", (event) => {
        const href = el.getAttribute("href");
        if (href && href.startsWith("#")) {
          event.preventDefault();
          const target = document.querySelector(href);
          closeModal(false, () => {
            if (!target) return;
            requestAnimationFrame(() => {
              target.scrollIntoView({
                behavior: prefersReduced ? "auto" : "smooth",
                block: "start",
              });
              history.pushState(null, "", href);
            });
          });
          return;
        }
        closeModal();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (!profileModal.classList.contains("is-open") && !closing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key !== "Tab" || closing) return;
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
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
