# Seif Al Qutob · Personal Portfolio

A clean, fast, production-ready personal website built with plain **HTML, CSS, and JavaScript**, with no build step and no dependencies.

## Workspace layout

This site lives in `portfolio/` next to other projects:

```
Personal/
├── portfolio/     ← you are here
└── projects/      ← Pulse Strike, Lumen Well, and future demos
```

See the [workspace README](../README.md) for the full map.

## Preview locally

### Portfolio only (unchanged)

```bash
cd portfolio
python -m http.server 8888
# http://localhost:8888
```

### Portfolio + projects (recommended)

```bash
cd ..   # Personal/
python -m http.server 8888
# Portfolio → http://localhost:8888/  (redirects to /portfolio/)
# Pulse Strike → http://localhost:8888/projects/pulse-strike/
# Lumen Well → http://localhost:8888/projects/lumen-well/
```

### Agent browser preview (Cursor MCP)

1. Enable Browser MCP in Cursor: `Settings → MCP`.
2. Run the local server (commands above).
3. Ask the agent to open the URL and verify layout/animations.

## Project structure

```
portfolio/
├── index.html
├── css/
│   ├── styles.css
│   └── motion.css
├── js/
│   ├── main.js
│   └── i18n.js
├── assets/
└── README.md
```

## How to make it yours

- **Colors / theme**: edit CSS variables under `:root` in `css/styles.css`.
- **Text & sections**: edit `index.html` (i18n keys in `js/i18n.js`).
### Adding a project card

Duplicate one of the `.project-card` links in `index.html` (Terra or Lumen Well) and point it at the new demo under `../projects/`.

## Deploy (GitHub Pages)

Deploy the repo root (not only `portfolio/`), so Terra and Lumen Well under `../projects/` keep working.

1. Create a GitHub repo and push this workspace.
2. Settings → Pages → deploy from `main` (root).
3. After the site is live, update the absolute URL in these files if it is not `https://seif739.github.io/portfolio/`:
   - `index.html` (canonical, Open Graph, JSON-LD)
   - `privacy.html`
   - `robots.txt` (repo root)
   - `sitemap.xml`
4. Push again. Later edits: commit + push; Pages republishes automatically.

Optional: a custom domain via Pages → Custom domain.

## Notes

- Fully responsive and keyboard accessible.
- Respects `prefers-reduced-motion`.
- EN / FR language toggle.
- Privacy page at `privacy.html` (not linked in the footer). Local design previews live under `_dev/portfolio-previews/` (not linked from the site).
- Analytics: Plausible script is included (`data-domain="seif739.github.io"`). Create a free site at https://plausible.io after Pages is live so stats start counting.
