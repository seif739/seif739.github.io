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
        description:
          "Seif Al Qutob · Software Engineering student at the University of Ottawa. React, TypeScript, data visualization, and agentic AI.",
      },
      nav: {
        about: "About",
        skills: "Skills",
        experience: "Experience",
        testimonials: "Testimonials",
        projects: "Projects",
        resume: "Résumé",
        contact: "Contact",
        cta: "Get in touch",
        primary: "Primary",
        switchLang: "Switch to French",
        menuToggle: "Toggle menu",
      },
      hero: {
        eyebrow: "Seeking full-time roles after Winter 2027 graduation",
        hi: "Hi, I'm",
        rolePrefix: "Software engineer building",
        roleSuffix: "web experiences.",
        rotateWords: [
          "fast, data driven",
          "production-ready",
          "accessible",
          "AI-assisted",
        ],
        role: "Software engineer",
        lead:
          "Across <strong>four co-op terms</strong> I've shipped production auth and SSO, built data-heavy industrial UIs in <strong>React</strong> and <strong>TypeScript</strong>, and designed AI agent workflows end to end · now looking for a full-time software engineering role after I graduate in Winter 2027.",
        viewWork: "View my work",
        resume: "View résumé",
        email: "Email",
        linkedin: "LinkedIn",
        github: "GitHub",
        socialLabel: "Quick links",
      },
      portal: {
        terra: "Terra",
        lumen: "Lumen Well",
        terraTag: "Live seismic globe",
        lumenTag: "Cinematic physics puzzle",
        terraLink: "Explore Terra, live seismic globe",
        lumenLink: "Enter Lumen Well, cinematic physics puzzle",
      },
      about: {
        title: "About me",
        subtitle: "A quick look at who I am and how I work.",
        p1:
          "I'm a Software Engineering student in the <strong>University of Ottawa COOP program</strong>, passionate about turning complex problems into clean, intuitive software. Across <strong>four co-op terms</strong> I've shipped production React/TypeScript features · including Aurora's authentication and single sign-on · built data visualization over massive industrial datasets, and designed AI agent workflows end to end.",
        p2:
          "I care about the details that make software feel effortless: thoughtful interactions, performance under load, and interfaces that stay accessible for everyone. I use modern AI tooling carefully while owning the design, tests, and handoff of code I'm proud to ship.",
        statCoops: "Co-op terms",
        statGrad: "Graduation",
        statLangs: "Languages",
        focus: "Focus",
        focusVal: "Frontend engineering & data driven UI",
        based: "Based in",
        basedVal: "Ottawa, Ontario 🇨🇦",
        studying: "Studying",
        studyingVal: "B.A.Sc. Software Engineering (Coop)",
        graduating: "Graduating",
        graduatingVal: "Winter 2027",
        languages: "Languages",
        languagesVal: "English · French · Arabic",
        cardRole: "Software Engineering Student · uOttawa",
        cardStatus: "Looking for a job · 2027",
        cardProof: "Proof",
        cardProofVal: "4 co-op terms · TypeScript / React · Auth + data UI",
        cardResume: "Résumé",
        cardEmail: "Email",
        connect: "Let's connect",
      },
      skills: {
        title: "Skills & toolkit",
        subtitle: "The technologies I reach for to build and ship.",
        filterLabel: "Filter skills by category",
        scrollbar: "Skills carousel scroll position",
        languages: "Languages",
        frameworks: "Frameworks & UI",
        ai: "AI & Agentic Dev",
        tools: "Tools & Platforms",
        data: "Data & Analysis",
        ways: "Ways of working",
        aiTesting: "AI assisted Testing",
        aoda: "Accessibility (AODA)",
      },
      experience: {
        title: "Experience",
        subtitle: "Where I've built and shipped real software.",
        current: "Current",
        latest: "Latest",
        education: "Education",
        job1Date: "May 2026 to Sep 2026",
        job2Date: "May 2025 to Sep 2025",
        job3Date: "Jan to Apr 2024 · Sep to Dec 2024",
        eduDate: "Sep 2022 to 2027",
        job1Role: "Software Engineering Coop",
        job1Org: "PDF Solutions · Aurora",
        job1d1:
          "Implemented Aurora’s authentication login page in TypeScript, including UI, multi-provider identity support, and single sign-on for a time-sensitive client deliverable.",
        job1d2:
          "Fixed front-end visualization bugs across large industrial datasets by tracing data flow and shipping maintainable solutions.",
        job1d3:
          "Designed and delivered solutions to production issues end to end, validating fixes across environments, documenting changes, and reviewing teammates' pull requests.",
        job1d4:
          "Collaborated on a remote distributed product team using Jira, GitHub, Microsoft Teams, and Docker, with daily syncs and clear written communication.",
        job2Role: "AI Workflow Developer Coop",
        job2Org: "Progineer Technologies",
        job2d1:
          "Designed an AI agent workflow using n8n and Hamsa for a conversational booking and email parsing system.",
        job2d2:
          "Built speech to text, email confirmation extraction, and appointment verification with webhook integrations.",
        job2d3:
          "Engineered and tested prompts to improve natural language understanding and reduce logic errors.",
        job3Role: "Software Engineering Coop",
        job3Org: "PDF Solutions",
        job3d1:
          "Built React/TypeScript modals with data visualization features using JSON data and the Carbon Design System.",
        job3d2:
          "Analyzed large datasets in Spotfire and presented findings to management during QBR meetings.",
        job3d3:
          "Wrote requirements and designs in JIRA; partnered with dev and QA across Spotfire, SQL Developer, SVN, and Oracle.",
        eduRole: "B.A.Sc. Software Engineering (Coop)",
        eduOrg: "University of Ottawa",
        eduD1: "Merit & Admission Scholarship recipient.",
        eduD2:
          "Coursework: Data Structures & Algorithms, Databases, Data Science, Operating Systems, UI Design, Software Quality Assurance.",
      },
      testimonials: {
        title: "Employer feedback",
        subtitle: "Coop evaluation highlights from engineers and managers I've worked with.",
        t1:
          "Seif showed real growth during his internship. He is starting to have more confidence researching and proposing designs and solutions to the tasks he is given. He shows he can think out of the box and use the latest technologies efficiently.",
        t1Eval: "Coop employer evaluation",
        t1Role: "Director of Software Development",
        t2:
          "Seif took on the coop role with the same vigor and completeness that we would expect of any other employee at PDF Solutions where expectations are high. He was effective remotely, very productive, pushed through challenges, and followed through every time.",
        t2Eval: "Coop employer evaluation",
        t2Role: "Software Development Leader & Full-Stack Engineer",
        t3:
          "We very much enjoyed and valued having Seif working with us, it was a good experience for us and his work moved us forward in a number of areas.",
        t3Eval: "Coop employer evaluation",
        t3Role: "Senior Director of Product Management",
        prev: "Previous testimonial",
        next: "Next testimonial",
        list: "Testimonials",
      },
      projects: {
        title: "Projects",
        subtitle: "Selected work I can share today.",
        live: "Live",
        play: "Play",
        explore: "Explore",
        new: "Featured experience",
        p2Kicker: "Cinematic physics puzzle",
        p2Title: "Lumen Well",
        p2Desc:
          "Guide a living glass pearl through eleven cinematic chambers with responsive sound and handcrafted shaders.",
        p3Kicker: "Live seismic intelligence",
        p3Title: "Terra",
        p3Desc:
          "A live seismic globe that turns earthquake data into cinematic exploration, from border fly-bys to animated quake clusters.",
        note:
          'Two interactive worlds exploring live data, atmosphere, and physics. Explore my <a href="https://www.linkedin.com/in/seif-al-qutob/" target="_blank" rel="noopener">LinkedIn</a> for the full story.',
      },
      resume: {
        title: "Résumé",
        subtitle: "The full story · read it inline or grab a copy.",
        langLabel: "Language",
        download: "Download PDF",
        openTab: "Open in new tab",
        downloadFr: "Télécharger le PDF",
        openTabFr: "Ouvrir dans un nouvel onglet",
        fallback: "Can't see the résumé?",
        fallbackLink: "Open the PDF directly.",
        fallbackFr: "Le CV ne s'affiche pas?",
        fallbackLinkFr: "Ouvrir le PDF directement.",
      },
      contact: {
        title: "Let's build something great",
        lead:
          "I'm looking for a full-time software engineering role after I graduate in Winter 2027. If you're hiring new grads for frontend or full-stack work, I'd love to hear from you.",
        hello: "Say hello",
        copyEmail: "Copy email",
        copyLinkedIn: "Copy LinkedIn",
        copied: "Copied",
        copyFailed: "Copy failed",
        email: "Email",
        linkedin: "LinkedIn",
        github: "GitHub",
        copyGitHub: "Copy GitHub",
      },
      footer: {
        note: "Designed & built with care ·",
        top: "Back to top ↑",
      },
      scroll: {
        hint: "Scroll",
        toAbout: "Scroll to about section",
        skip: "Skip to content",
      },
      profile: {
        open: "Open profile panel",
        closeLabel: "Close profile panel",
        hint: "Click me",
        status: "Looking for a job · 2027",
        role: "Software Engineering · uOttawa",
        msg: "Four co-op terms · frontend, auth, and data UI · looking for a full-time role after I graduate.",
        picksLabel: "Start with",
        picksAria: "Suggested paths",
        pickWorkKicker: "Build",
        pickWorkTitle: "See what I ship",
        pickWorkSub: "Live projects and demos",
        pickPathKicker: "Path",
        pickPathTitle: "Follow the timeline",
        pickPathSub: "Internships and impact",
        pickResumeKicker: "PDF",
        pickResumeTitle: "Open the résumé",
        pickResumeSub: "Full CV in a new tab",
        connectLabel: "Quick connect",
        connectEmail: "Email",
        ctaContact: "Say hello",
        escHint: "Press <kbd>Esc</kbd> to close",
      },
    },
    fr: {
      meta: {
        title: "Seif Al Qutob · Ingénieur logiciel",
        description:
          "Seif Al Qutob · Étudiant en génie logiciel à l'Université d'Ottawa. React, TypeScript, visualisation de données et IA agentique.",
      },
      nav: {
        about: "À propos",
        skills: "Compétences",
        experience: "Expérience",
        testimonials: "Témoignages",
        projects: "Projets",
        resume: "CV",
        contact: "Contact",
        cta: "Me joindre",
        primary: "Navigation principale",
        switchLang: "Passer à l'anglais",
        menuToggle: "Ouvrir le menu",
      },
      hero: {
        eyebrow: "En recherche d'un poste permanent après l'obtention du diplôme · Hiver 2027",
        hi: "Salut,",
        rolePrefix: "Ingénieur logiciel · expériences",
        roleSuffix: ".",
        rotateWords: [
          "rapides et data driven",
          "prêtes pour la prod",
          "accessibles",
          "assistées par l'IA",
        ],
        role: "Ingénieur logiciel",
        lead:
          "Au fil de <strong>quatre stages COOP</strong>, j'ai livré de l'authentification et du SSO en production, construit des interfaces industrielles riches en données avec <strong>React</strong> et <strong>TypeScript</strong>, et conçu des flux d'agents IA de bout en bout · je cherche maintenant un poste permanent en génie logiciel après mon diplôme à l'hiver 2027.",
        viewWork: "Voir mes projets",
        resume: "Voir le CV",
        email: "Courriel",
        linkedin: "LinkedIn",
        github: "GitHub",
        socialLabel: "Liens rapides",
      },
      portal: {
        terra: "Terra",
        lumen: "Lumen Well",
        terraTag: "Globe sismique en direct",
        lumenTag: "Casse-tête physique cinématique",
        terraLink: "Explorer Terra, globe sismique en direct",
        lumenLink: "Entrer dans Lumen Well, casse-tête physique cinématique",
      },
      about: {
        title: "À propos",
        subtitle: "Un aperçu de qui je suis et de ma façon de travailler.",
        p1:
          "Je suis étudiant en génie logiciel dans le <strong>programme COOP de l'Université d'Ottawa</strong>, passionné par la transformation de problèmes complexes en logiciels clairs et intuitifs. Au cours de <strong>quatre stages COOP</strong>, j'ai livré des fonctionnalités React/TypeScript en production · notamment l'authentification et le SSO d'Aurora · créé de la visualisation sur d'immenses jeux de données industriels et conçu des flux d'agents IA de bout en bout.",
        p2:
          "Les détails comptent : interactions réfléchies, performance sous charge et interfaces accessibles à tous. J'utilise les outils d'IA avec discernement, tout en assumant le design, les tests et la livraison d'un code dont je suis fier.",
        statCoops: "Stages COOP",
        statGrad: "Diplôme",
        statLangs: "Langues",
        focus: "Domaine",
        focusVal: "Ingénierie frontale et interfaces pilotées par les données",
        based: "Basé à",
        basedVal: "Ottawa, Ontario 🇨🇦",
        studying: "Études",
        studyingVal: "B.Ing. génie logiciel (COOP)",
        graduating: "Diplôme",
        graduatingVal: "Hiver 2027",
        languages: "Langues",
        languagesVal: "Anglais · Français · Arabe",
        cardRole: "Étudiant en génie logiciel · uOttawa",
        cardStatus: "Recherche un emploi · 2027",
        cardProof: "Preuve",
        cardProofVal: "4 stages COOP · TypeScript / React · Auth + UI data",
        cardResume: "CV",
        cardEmail: "Courriel",
        connect: "Restons en contact",
      },
      skills: {
        title: "Compétences",
        subtitle: "Technologies que j'utilise pour livrer.",
        filterLabel: "Filtrer les compétences par catégorie",
        scrollbar: "Position de défilement des compétences",
        languages: "Langages",
        frameworks: "Frameworks et UI",
        ai: "IA et dev agentique",
        tools: "Outils et plateformes",
        data: "Données et analyse",
        ways: "Façons de travailler",
        aiTesting: "Tests assistés par IA",
        aoda: "Accessibilité (LAPHO)",
      },
      experience: {
        title: "Expérience",
        subtitle: "Où j'ai construit et livré de vrais logiciels.",
        current: "En cours",
        latest: "Plus récent",
        education: "Éducation",
        job1Date: "Mai 2026 à Sep 2026",
        job2Date: "Mai 2025 à Sep 2025",
        job3Date: "Jan à Avr 2024 · Sep à Déc 2024",
        eduDate: "Sep 2022 à 2027",
        job1Role: "Stagiaire en génie logiciel",
        job1Org: "PDF Solutions · Aurora",
        job1d1:
          "Mise en place de la page d’authentification d’Aurora en TypeScript : interface, fournisseurs d’identité multiples et authentification unique pour une livraison client urgente.",
        job1d2:
          "Correction de bogues de visualisation front-end sur de grands jeux de données industriels en ciblant le flux de données et des correctifs maintenables.",
        job1d3:
          "Conception et livraison de solutions aux problèmes de production de bout en bout : validation multi-environnements, documentation des changements et revue des pull requests de l’équipe.",
        job1d4:
          "Collaboration à distance sur une équipe produit distribuée avec Jira, GitHub, Microsoft Teams et Docker, via syncs quotidiens et communication écrite claire.",
        job2Role: "Stagiaire développeur de flux IA",
        job2Org: "Progineer Technologies",
        job2d1:
          "Conception d'un flux d'agent IA avec n8n et Hamsa pour la réservation conversationnelle et l'analyse de courriels.",
        job2d2:
          "Mise en place de la reconnaissance vocale, de l'extraction de confirmations et de la vérification de rendez vous via webhooks.",
        job2d3:
          "Ingénierie et tests de prompts pour améliorer la compréhension du langage naturel et réduire les erreurs logiques.",
        job3Role: "Stagiaire en génie logiciel",
        job3Org: "PDF Solutions",
        job3d1:
          "Modales React/TypeScript avec visualisation de données (JSON) et Carbon Design System.",
        job3d2:
          "Analyse de grands jeux de données dans Spotfire et présentation des résultats à la direction lors des QBR.",
        job3d3:
          "Rédaction d'exigences et de designs dans JIRA; collaboration avec dev et QA (Spotfire, SQL Developer, SVN, Oracle).",
        eduRole: "B.Ing. génie logiciel (COOP)",
        eduOrg: "Université d'Ottawa",
        eduD1: "Boursier au mérite et à l'admission.",
        eduD2:
          "Cours : structures de données et algorithmes, bases de données, science des données, systèmes d'exploitation, design UI, assurance qualité logicielle.",
      },
      testimonials: {
        title: "Retours d'employeurs",
        subtitle: "Extraits d'évaluations de stages par des ingénieurs et gestionnaires.",
        t1:
          "Seif a montré une réelle progression durant son stage. Il gagne en confiance pour rechercher et proposer des conceptions et des solutions aux tâches qui lui sont confiées. Il sait penser autrement et utiliser efficacement les technologies les plus récentes.",
        t1Eval: "Évaluation de stage",
        t1Role: "Directeur du développement logiciel",
        t2:
          "Seif a abordé son stage avec la même rigueur et le même engagement que nos employés permanents chez PDF Solutions, où les attentes sont élevées. Efficace à distance, très productif, il a surmonté les défis et a toujours livré.",
        t2Eval: "Évaluation de stage",
        t2Role: "Responsable du développement logiciel et ingénieur full-stack",
        t3:
          "Nous avons beaucoup apprécié et valorisé le travail de Seif avec nous; ce fut une bonne expérience et son travail nous a fait avancer sur plusieurs fronts.",
        t3Eval: "Évaluation de stage",
        t3Role: "Directeur principal de la gestion de produit",
        prev: "Témoignage précédent",
        next: "Témoignage suivant",
        list: "Témoignages",
      },
      projects: {
        title: "Projets",
        subtitle: "Travaux que je peux partager aujourd'hui.",
        live: "En ligne",
        play: "Jouer",
        explore: "Explorer",
        new: "Expérience vedette",
        p2Kicker: "Casse-tête physique cinématique",
        p2Title: "Lumen Well",
        p2Desc:
          "Guidez une perle de verre vivante à travers onze chambres cinématiques avec un son réactif et des shaders sur mesure.",
        p3Kicker: "Intelligence sismique en direct",
        p3Title: "Terra",
        p3Desc:
          "Un globe sismique en direct qui transforme les données de tremblements de terre en exploration cinématique, des survols de frontières aux grappes de séismes animées.",
        note:
          'Deux mondes interactifs qui explorent les données en direct, l’atmosphère et la physique. Consultez mon <a href="https://www.linkedin.com/in/seif-al-qutob/" target="_blank" rel="noopener">LinkedIn</a> pour en savoir plus.',
      },
      resume: {
        title: "CV",
        subtitle: "Le parcours complet · lisez en ligne ou téléchargez.",
        langLabel: "Langue",
        download: "Télécharger le PDF",
        openTab: "Ouvrir dans un nouvel onglet",
        downloadFr: "Télécharger le PDF",
        openTabFr: "Ouvrir dans un nouvel onglet",
        fallback: "Le CV ne s'affiche pas?",
        fallbackLink: "Ouvrir le PDF directement.",
        fallbackFr: "Le CV ne s'affiche pas?",
        fallbackLinkFr: "Ouvrir le PDF directement.",
      },
      contact: {
        title: "Bâtissons ensemble",
        lead:
          "Je cherche un poste permanent en génie logiciel après mon diplôme à l'hiver 2027. Si vous recrutez des new grads en front-end ou full-stack, j'aimerais avoir de vos nouvelles.",
        hello: "Dire bonjour",
        copyEmail: "Copier le courriel",
        copyLinkedIn: "Copier LinkedIn",
        copied: "Copié",
        copyFailed: "Copie impossible",
        email: "Courriel",
        linkedin: "LinkedIn",
        github: "GitHub",
        copyGitHub: "Copier GitHub",
      },
      footer: {
        note: "Conçu et développé avec soin ·",
        top: "Retour en haut ↑",
      },
      scroll: {
        hint: "Défiler",
        toAbout: "Défiler vers à propos",
        skip: "Aller au contenu",
      },
      profile: {
        open: "Ouvrir le panneau de profil",
        closeLabel: "Fermer le panneau de profil",
        hint: "Cliquez",
        status: "Recherche un emploi · 2027",
        role: "Génie logiciel · uOttawa",
        msg: "Quatre stages COOP · front-end, auth et UI data · en recherche d'un poste permanent après mon diplôme.",
        picksLabel: "Commencer par",
        picksAria: "Chemins suggérés",
        pickWorkKicker: "Build",
        pickWorkTitle: "Voir ce que je livre",
        pickWorkSub: "Projets et démos en ligne",
        pickPathKicker: "Parcours",
        pickPathTitle: "Suivre la chronologie",
        pickPathSub: "Stages et impact",
        pickResumeKicker: "PDF",
        pickResumeTitle: "Ouvrir le CV",
        pickResumeSub: "CV complet dans un nouvel onglet",
        connectLabel: "Connexion rapide",
        connectEmail: "Email",
        ctaContact: "Dire bonjour",
        escHint: "Appuyez sur <kbd>Échap</kbd> pour fermer",
      },
    },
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
      const label =
        toggle.id === "resumeLangToggle" && dict.resume?.langLabel
          ? dict.resume.langLabel
          : dict.nav.switchLang;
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
