/* =========================================================
   Bilingual i18n · English / Français (Ottawa)
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "lang";

  const T = {
    en: {
      meta: {
        title: "Seif Al Qutob · Software Engineer",
        description: "Seif Al Qutob · Software Engineering student at the University of Ottawa. React, TypeScript, data visualization, and agentic AI."
      },
      nav: {
        about: "About",
        experience: "Experience",
        projects: "Work",
        resume: "Résumé",
        cta: "Contact",
        primary: "Primary",
        switchLang: "Switch to French",
        menuToggle: "Toggle menu",
        pdf: "assets/Seif-Al-Qutob-CV.pdf?v=20260909copy"
      },
      hero: {
        role: "Software engineer",
        viewWork: "View my work",
        resume: "View résumé",
        email: "Email",
        linkedin: "LinkedIn",
        github: "GitHub",
        socialLabel: "Quick links"
      },
      portal: {
        terra: "Terra",
        lumen: "Lumen Well",
        terraTag: "Live seismic globe",
        lumenTag: "Cinematic physics puzzle",
        terraLink: "Explore Terra, live seismic globe",
        lumenLink: "Enter Lumen Well, cinematic physics puzzle"
      },
      about: {
        title: "About me",
        p1: "I’m Seif, a software engineering student at the University of Ottawa. Across four co-op terms, I’ve built tools for exploring industrial data, implemented single sign-on and connected voice and email in a booking system.",
        p2: "I’m drawn to interfaces that make complex systems easier to understand. At work, that means helping people read large datasets. In Terra, it means showing how earthquakes unfold across time and distance.",
        location: "Ottawa, Canada",
        languages: "English · French · Arabic"
      },
      skills: {
        title: "Technical skills",
        ui: "Web interfaces",
        data: "Data & automation",
        graphics: "Interactive graphics",
        tools: "Development tools"
      },
      obs: {
        title: "The Observatory", hole: "Black hole", giant: "Gas giant", rings: "Ice rings",
        holeTip: "Drag the black hole to bend the light around it.",
        giantTip: "Drag across the clouds to stir a storm.",
        ringsTip: "Drag through the rings to send a ripple across the ice.",
        prev: "Previous experiment", next: "Next experiment", flip: "Flip",
        pause: "Pause", resume: "Resume", reset: "Reset",
        help: "Swipe between worlds or use the arrow keys. Space flips the view. Enter triggers the effect.",
      },
      experience: {
        title: "Experience & education",
        job1Date: "May – Sep 2026",
        job2Date: "May – Sep 2025",
        job3Date: "Jan – Apr & Sep – Dec 2024",
        eduDate: "Sep 2022 – Winter 2027",
        job1Role: "Software Engineering Co-op",
        job1Org: "PDF Solutions · Aurora",
        job1d1: "Built Aurora’s sign-in page in TypeScript with support for multiple identity providers and single sign-on.",
        job1d2: "Traced data through the front end to fix visualization bugs affecting large industrial datasets.",
        job1d3: "Verified production fixes across environments and reviewed teammates’ pull requests.",
        job2Role: "AI Workflow Developer Co-op",
        job2Org: "Progineer Technologies",
        job2d1: "Built a conversational booking workflow with n8n and Hamsa.",
        job2d2: "Connected speech recognition, email parsing and appointment verification through webhooks.",
        job2d3: "Tested and refined prompts to reduce errors in the booking logic.",
        job3Role: "Software Engineering Co-op",
        job3Org: "PDF Solutions",
        job3d1: "Built React and TypeScript dialogs to visualize JSON data with IBM’s Carbon Design System.",
        job3d2: "Analyzed industrial data in Spotfire and presented findings to management at quarterly reviews.",
        job3d3: "Documented requirements and designs in Jira with developers and QA engineers.",
        eduRole: "B.A.Sc. in Software Engineering (Co-op)",
        eduOrg: "University of Ottawa",
        eduD1: "Received admission and merit scholarships.",
        eduD2: "Coursework in algorithms, databases, operating systems, interface design and software quality assurance."
      },
      testimonials: {
        title: "Employer feedback",
        t1: "He shows he can think out of the box and use the latest technologies efficiently.",
        t1Role: "Director of Software Development",
        t2: "He was effective remotely, very productive, pushed through challenges, and followed through every time.",
        t2Role: "Software Development Leader & Full-Stack Engineer",
        t3: "We very much enjoyed and valued having Seif working with us, it was a good experience for us and his work moved us forward in a number of areas.",
        t3Role: "Senior Director of Product Management"
      },
      projects: {
        title: "Selected work",
        terraKicker: "Data visualization",
        terraDesc: "Explore recent earthquakes on a 3D globe. Compare events and follow clusters as they form over time.",
        terraNote: "I mapped USGS earthquake coordinates onto a sphere and grouped nearby events using time and distance limits that vary with magnitude. The clusters highlight possible sequences without labelling every nearby quake an aftershock.",
        playPreview: "Play preview",
        pausePreview: "Pause preview",
        terraAction: "Explore Terra",
        lumenKicker: "Physics puzzle",
        lumenDesc: "Guide a glass pearl through eleven chambers. Each move brings the board to life with light and sound.",
        lumenNote: "I built the pearl’s lighting with custom shaders. To keep the first move smooth, I set a pixel budget before play starts so the renderer can reuse its buffers when the opening scene ends.",
        lumenAction: "Play Lumen Well",
        source: "Source code",
        notes: "How I built it"
      },
      contact: {
        title: "Get in touch",
        lead: "I’m looking for a full-time frontend or full-stack role after I graduate in winter 2027. If you’re hiring, I’d love to hear from you.",
        hello: "Email me",
        copyEmail: "Copy email",
        copyLinkedIn: "Copy LinkedIn",
        copied: "Copied",
        copyFailed: "Copy failed",
        email: "Email",
        linkedin: "LinkedIn",
        github: "GitHub",
        copyGitHub: "Copy GitHub"
      },
      footer: {
        note: "Designed & built with care ·",
        top: "Back to top ↑"
      },
      scroll: {
        hint: "Scroll",
        skip: "Skip to content",
        toWork: "Scroll to selected projects"
      }
    },
    fr: {
      meta: {
        title: "Seif Al Qutob · Ingénieur logiciel",
        description: "Seif Al Qutob · Étudiant en génie logiciel à l'Université d'Ottawa. React, TypeScript, visualisation de données et IA agentique."
      },
      nav: {
        about: "À propos",
        experience: "Expérience",
        projects: "Projets",
        resume: "CV",
        cta: "Contact",
        primary: "Navigation principale",
        switchLang: "Passer à l'anglais",
        menuToggle: "Ouvrir le menu",
        pdf: "assets/Seif-Al-Qutob-CV-FR.pdf?v=20260909copy"
      },
      hero: {
        role: "Ingénieur logiciel",
        viewWork: "Voir mes projets",
        resume: "Voir le CV",
        email: "Courriel",
        linkedin: "LinkedIn",
        github: "GitHub",
        socialLabel: "Liens rapides"
      },
      portal: {
        terra: "Terra",
        lumen: "Lumen Well",
        terraTag: "Globe sismique en direct",
        lumenTag: "Casse-tête physique cinématique",
        terraLink: "Explorer Terra, globe sismique en direct",
        lumenLink: "Entrer dans Lumen Well, casse-tête physique cinématique"
      },
      about: {
        title: "À propos",
        p1: "Je m’appelle Seif et j’étudie en génie logiciel à l’Université d’Ottawa. Au cours de quatre stages, j’ai développé des outils de visualisation de données industrielles, intégré l’authentification unique et relié la voix et le courriel dans un système de réservation.",
        p2: "J’aime concevoir des interfaces qui rendent les systèmes complexes plus faciles à comprendre. Au travail, j’aide les gens à interpréter de grands ensembles de données. Dans Terra, je montre comment les séismes se répartissent dans le temps et l’espace.",
        location: "Ottawa, Canada",
        languages: "Anglais · Français · Arabe"
      },
      skills: {
        title: "Compétences techniques",
        ui: "Interfaces web",
        data: "Données et automatisation",
        graphics: "Graphisme interactif",
        tools: "Outils de développement"
      },
      obs: {
        title: "L’Observatoire", hole: "Trou noir", giant: "Géante gazeuse", rings: "Anneaux de glace",
        holeTip: "Déplacez le trou noir pour dévier la lumière.",
        giantTip: "Glissez sur les nuages pour créer une tempête.",
        ringsTip: "Glissez sur les anneaux pour faire onduler la glace.",
        prev: "Expérience précédente", next: "Expérience suivante", flip: "Retourner",
        pause: "Pause", resume: "Reprendre", reset: "Réinitialiser",
        help: "Balayez ou utilisez les flèches pour changer de monde. Espace retourne la vue. Entrée déclenche l’effet.",
      },
      experience: {
        title: "Expérience et formation",
        job1Date: "Mai – sept. 2026",
        job2Date: "Mai – sept. 2025",
        job3Date: "Janv. – avr. et sept. – déc. 2024",
        eduDate: "Sept. 2022 – hiver 2027",
        job1Role: "Stagiaire en génie logiciel",
        job1Org: "PDF Solutions · Aurora",
        job1d1: "Développé la page de connexion d’Aurora en TypeScript avec plusieurs fournisseurs d’identité et l’authentification unique.",
        job1d2: "Suivi le parcours des données dans l’interface pour corriger des erreurs de visualisation de grands ensembles de données industrielles.",
        job1d3: "Vérifié les correctifs dans plusieurs environnements et révisé le code de mes collègues.",
        job2Role: "Stagiaire en automatisation par IA",
        job2Org: "Progineer Technologies",
        job2d1: "Créé un système de réservation conversationnel avec n8n et Hamsa.",
        job2d2: "Relié la reconnaissance vocale, l’analyse de courriels et la vérification des rendez-vous au moyen de webhooks.",
        job2d3: "Testé et ajusté les instructions de l’agent pour réduire les erreurs de réservation.",
        job3Role: "Stagiaire en génie logiciel",
        job3Org: "PDF Solutions",
        job3d1: "Conçu des fenêtres de dialogue en React et TypeScript pour visualiser des données JSON avec le système Carbon d’IBM.",
        job3d2: "Analysé des données industrielles dans Spotfire et présenté les résultats à la direction lors des bilans trimestriels.",
        job3d3: "Documenté les exigences et les choix de conception dans Jira avec les équipes de développement et d’assurance qualité.",
        eduRole: "B.Sc.A. en génie logiciel (régime coopératif)",
        eduOrg: "Université d'Ottawa",
        eduD1: "Bourses d’admission et de mérite.",
        eduD2: "Cours en algorithmique, bases de données, systèmes d’exploitation, conception d’interfaces et assurance qualité logicielle."
      },
      testimonials: {
        title: "Retours d'employeurs",
        t1: "Il sait penser autrement et utiliser efficacement les technologies les plus récentes.",
        t1Role: "Directeur du développement logiciel",
        t2: "Efficace à distance, très productif, il a surmonté les défis et a toujours livré.",
        t2Role: "Responsable du développement logiciel et ingénieur full-stack",
        t3: "Nous avons beaucoup apprécié le travail de Seif au sein de notre équipe. Ce fut une bonne expérience et son travail nous a fait avancer sur plusieurs fronts.",
        t3Role: "Directeur principal de la gestion de produit"
      },
      projects: {
        title: "Projets sélectionnés",
        terraKicker: "Visualisation de données",
        terraDesc: "Explorez les séismes récents sur un globe en 3D. Comparez les événements et suivez l’évolution des groupes de séismes.",
        terraNote: "J’ai projeté les coordonnées des séismes de l’USGS sur une sphère et regroupé les événements selon des seuils de temps et de distance qui varient avec la magnitude. Les groupes indiquent des séquences possibles sans classer chaque séisme proche comme une réplique.",
        playPreview: "Lire l’aperçu",
        pausePreview: "Mettre l’aperçu en pause",
        terraAction: "Explorer Terra",
        lumenKicker: "Jeu de réflexion et de physique",
        lumenDesc: "Guidez une perle de verre à travers onze salles. Chaque mouvement anime le plateau avec des effets de lumière et de son.",
        lumenNote: "J’ai créé l’éclairage de la perle avec des shaders sur mesure. Pour éviter un à-coup au premier mouvement, je fixe une limite de pixels dès le chargement. Le moteur peut ainsi réutiliser ses tampons après la scène d’ouverture.",
        lumenAction: "Jouer à Lumen Well",
        source: "Code source",
        notes: "Choix techniques"
      },
      contact: {
        title: "Contactez-moi",
        lead: "Je cherche un poste à temps plein en développement front-end ou full-stack après la fin de mes études à l’hiver 2027. Si vous recrutez, j’aimerais en discuter avec vous.",
        hello: "M’écrire",
        copyEmail: "Copier le courriel",
        copyLinkedIn: "Copier LinkedIn",
        copied: "Copié",
        copyFailed: "Copie impossible",
        email: "Courriel",
        linkedin: "LinkedIn",
        github: "GitHub",
        copyGitHub: "Copier GitHub"
      },
      footer: {
        note: "Conçu et développé avec soin ·",
        top: "Retour en haut ↑"
      },
      scroll: {
        hint: "Défiler",
        skip: "Aller au contenu",
        toWork: "Aller aux projets"
      }
    }
  };

  function getNested(obj, path) {
    return path.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : null), obj);
  }

  function getCurrentLang() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "fr" || stored === "en") return stored;
    return document.documentElement.getAttribute("lang") === "fr" ? "fr" : "en";
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function applyLanguageContent(lang) {
    const dict = T[lang] || T.en;
    document.documentElement.setAttribute("lang", lang === "fr" ? "fr" : "en");
    localStorage.setItem(STORAGE_KEY, lang);

    document.title = dict.meta.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", dict.meta.description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDesc = document.querySelector('meta[property="og:description"]');
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    const ogLocale = document.querySelector('meta[property="og:locale"]');
    if (ogTitle) ogTitle.setAttribute("content", dict.meta.title);
    if (ogDesc) ogDesc.setAttribute("content", dict.meta.description);
    if (twTitle) twTitle.setAttribute("content", dict.meta.title);
    if (twDesc) twDesc.setAttribute("content", dict.meta.description);
    if (ogLocale) ogLocale.setAttribute("content", lang === "fr" ? "fr_CA" : "en_CA");

    try {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", lang);
      window.history.replaceState({}, "", url);
    } catch (_) { /* ignore */ }

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = getNested(dict, key);
      if (val != null) el.textContent = val;
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      const val = getNested(dict, key);
      if (val != null) el.innerHTML = val;
    });

    document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.getAttribute("data-i18n-attr").split(";").forEach((pair) => {
        const [attr, key] = pair.split(":").map((s) => s.trim());
        const val = getNested(dict, key);
        if (val != null && attr) el.setAttribute(attr, val);
      });
    });

    document.querySelectorAll(".lang-toggle").forEach((toggle) => {
      const label = dict.nav.switchLang;
      toggle.setAttribute("aria-label", label);
      toggle.dataset.active = lang;
      toggle.querySelectorAll(".lang-toggle__opt").forEach((opt) => {
        const isActive = opt.dataset.lang === lang;
        opt.classList.toggle("is-active", isActive);
      });
    });

    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang } }));
  }

  const LANG_DISSOLVE_OUT_MS = 480;
  const LANG_DISSOLVE_IN_MS = 520;

  let langBusy = false;

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function clearLangFxClasses() {
    document.documentElement.classList.remove("lang-fx-dissolve-out", "lang-fx-dissolve-in");
  }

  async function playLangTransition(lang) {
    const html = document.documentElement;
    const targets = document.querySelectorAll(".lang-fx-target");

    clearLangFxClasses();
    html.classList.add("lang-fx-dissolve-out");
    await wait(LANG_DISSOLVE_OUT_MS);

    applyLanguageContent(lang);
    targets.forEach((el) => { el.style.opacity = "0"; });
    html.classList.remove("lang-fx-dissolve-out");
    void html.offsetWidth;
    html.classList.add("lang-fx-dissolve-in");
    await wait(LANG_DISSOLVE_IN_MS);
    html.classList.remove("lang-fx-dissolve-in");
    targets.forEach((el) => { el.style.opacity = ""; });
  }

  async function applyLanguage(lang, { animate = true } = {}) {
    if (lang !== "en" && lang !== "fr") lang = "en";
    if (getCurrentLang() === lang || langBusy) return;
    langBusy = true;

    const shouldAnimate = animate && !prefersReducedMotion();
    if (shouldAnimate) {
      await playLangTransition(lang);
    } else {
      applyLanguageContent(lang);
    }

    langBusy = false;
  }

  function initI18n() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("lang");
    const stored = localStorage.getItem(STORAGE_KEY);
    const lang =
      fromUrl === "fr" || fromUrl === "en"
        ? fromUrl
        : stored === "fr" || stored === "en"
          ? stored
          : "en";
    applyLanguageContent(lang);

    document.querySelectorAll(".lang-toggle").forEach((toggle) => {
      toggle.addEventListener("click", () => {
        const next = getCurrentLang() === "en" ? "fr" : "en";
        applyLanguage(next);
      });
    });
  }

  window.PortfolioI18n = { applyLanguage, applyLanguageContent, getCurrentLang, T };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initI18n);
  } else {
    initI18n();
  }
})();
