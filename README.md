# translation-website

Offline Chinese (Mandarin + Cantonese) → English live translator, built as an
installable iPhone PWA. See [PLAN.md](PLAN.md) for the full plan and phases.

Live site: https://pearsonkyle.github.io/translation-website/

## Develop

```sh
npm ci
npm run models   # one-time: download the speech engine + model (about 166 MB)
npm run dev      # http://localhost:5173/translation-website/
npm run test     # Vitest + React Testing Library
npm run lint     # ESLint + Prettier check
npm run build    # type-check + production build to dist/
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which lints, tests,
builds and publishes `dist/` to GitHub Pages. Pull requests run the same checks
without deploying. Hosting trade-offs are in [docs/hosting.md](docs/hosting.md).

## Install on iPhone

Open the live site in Safari → Share → Add to Home Screen. Open it once while
online so the service worker caches the app; after that it opens offline.
