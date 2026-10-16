# Agent guide

Shared instructions for every coding agent working in this repo (Cursor, ChatGPT Codex, others).
GitHub `main` is the single source of truth. It deploys straight to GitHub Pages at
https://seif739.github.io/, so anything merged to `main` is live.

## Layout

- `index.html` redirects `/` to `/portfolio/`. `404.html`, `robots.txt`, `.nojekyll` sit at the root.
- `portfolio/` is the personal site. Canonical URL: https://seif739.github.io/portfolio/
- `projects/terra/` and `projects/lumen-well/` are the two demos the portfolio links to. They load fonts from `portfolio/assets/fonts/`.
- The repo only carries the live site. Other local folders (other demos, `hero-lab/`, `previews/`) are gitignored on purpose; do not re-add them.

## Stack rules

- Static site, no build step. Semantic HTML, CSS custom properties, vanilla JS (ES modules where used).
- Do not convert `portfolio/` or existing projects to React or Tailwind unless explicitly asked.
- Three.js loads through import maps: vendored in `portfolio/assets/vendor/` and `projects/terra/vendor/`, from jsDelivr in Lumen Well. GSAP, ScrollTrigger, MorphSVG, and Lenis load from jsDelivr.
- Fonts: Sora, Inter, JetBrains Mono, self-hosted in `portfolio/assets/fonts/`.
- All visible portfolio copy is bilingual. Every `data-i18n` key needs both EN and FR entries in `portfolio/js/i18n.js`.
- Respect `prefers-reduced-motion` in every animation.
- When a CSS or JS file changes, bump its `?v=` query string in the HTML that loads it so browsers drop the cached copy.

## Portfolio hero ("Horizon")

- `portfolio/js/hero-scene.js`: one WebGL canvas with two orbs, a Terra night-side globe and a Lumen pearl, linked to `../projects/terra/` and `../projects/lumen-well/`.
- The pearl interior comes from `projects/lumen-well/js/pearl-light.js` (`PEARL_LIGHT_GLSL`), shared with the Lumen Well game. Changing it changes both.
- `portfolio/js/hero-text.js`: per-letter spring physics on the name.
- `portfolio/css/hero-horizon.css`: hero layout. `main.js` adds `.is-playing` to `#heroLaunch` after the site intro.

## Local preview

From the repo root: `python -m http.server 8888`, then open http://127.0.0.1:8888/portfolio/

## Workflow

- Work on a branch and open a pull request into `main`. Keep each PR to one topic.
- Never commit secrets.
- Local-only files are listed in `.gitignore`. Do not commit them.
