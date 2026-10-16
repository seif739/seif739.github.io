# seif739.github.io

Personal portfolio and the interactive projects it links to, published with GitHub Pages
at https://seif739.github.io/portfolio/

```
├── portfolio/          # The personal site
├── projects/terra/     # Live seismic globe
├── projects/lumen-well/# Cinematic physics puzzle
├── 404.html            # GitHub Pages not-found page
├── robots.txt
├── .nojekyll
└── index.html          # Redirects / to /portfolio/
```

Static files only, no build step. See `AGENTS.md` for conventions shared by every coding agent.

## Local preview

```bash
python -m http.server 8888
```

Then open http://127.0.0.1:8888/portfolio/

## Deploy

Pushing to `main` publishes the site (Settings → Pages → Deploy from branch `main`, `/ (root)`).
