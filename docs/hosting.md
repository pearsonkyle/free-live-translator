# Hosting notes

Primary host: GitHub Pages at `https://pearsonkyle.github.io/translation-website/`.
Optional second host: Cloudflare Pages at `https://translation-website.pages.dev/`.
Both deploy from `.github/workflows/deploy.yml` on every push to `main`.

## Cloudflare Pages setup

The `deploy-cloudflare` job is skipped until both repository secrets exist:

1. Cloudflare dashboard → My Profile → API Tokens → Create Token → Create Custom
   Token. Permission: **Account · Cloudflare Pages · Edit**, scoped to your account.
2. Copy the Account ID from the Workers & Pages overview.
3. GitHub → Settings → Secrets and variables → Actions → add
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

The job builds with `BASE_PATH=/`, creates the `translation-website` Pages
project if it does not exist, and deploys `dist/`. Cloudflare honours
`public/_headers`, so the site there is cross-origin isolated.

## Base path

GitHub Pages serves project sites under `/<repo>/`; Cloudflare serves from `/`.
`BASE_PATH` in `src/config/pwa.ts` is the single source of truth (default
`/translation-website/`, override with the `BASE_PATH` env var at build time);
Vite `base`, the PWA `start_url`/`scope` and the Workbox navigate fallback all
derive from it.

## No custom headers → no cross-origin isolation

GitHub Pages cannot send `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy`,
so `public/_headers` is ignored there (it is kept for Cloudflare Pages / Netlify).
Without those headers `crossOriginIsolated` is false and `SharedArrayBuffer`
is unavailable, so the **threaded** sherpa-onnx WASM build cannot run.

Options, in order of preference:

1. **Single-thread sherpa-onnx WASM build (default plan).** No isolation needed.
   SenseVoice is non-autoregressive, so it may still be fast enough. Phase 1
   measures the real-time factor on device; the gate is RTF ≤ 0.5.
2. **Service worker adds COOP/COEP** (the `coi-serviceworker` technique). Only
   one service worker can control the scope, so this would have to be built into
   our Workbox worker (vite-plugin-pwa `injectManifest` mode) rather than adding
   `coi-serviceworker` alongside it. Costs: the first load is not isolated and
   needs a reload; every cross-origin resource must send CORP/CORS headers;
   behaviour in iOS standalone mode must be verified on device.
3. **Move hosting** to Cloudflare Pages or Netlify, where `_headers` works.

Only revisit 2 or 3 if Phase 1 shows the single-thread build is too slow.

## Large model files

GitHub blocks files over 100 MB in git (warns over 50 MB), and a Pages site
should stay under ~1 GB. The SenseVoice int8 model is roughly 230 MB, so it
cannot be committed as a normal file. Phase 1/5 options:

- Split model files into < 50 MB chunks committed to the repo (or downloaded at
  build time in the workflow) and reassembled by the downloader, which already
  verifies per-file SHA-256.
- Download models at workflow build time from Hugging Face / GitHub Releases into
  `dist/models/` so they are served same-origin without living in git history.
  Note that Pages also caps a single deployed file at 100 MB, so chunking is
  still needed for the largest files.
- Git LFS is **not** served by Pages, so it is not an option on its own.
- Cloudflare Pages caps a single file at **25 MiB** (20,000 files per deploy),
  so on Cloudflare the chunks must be under 25 MiB. Chunking at ~20 MiB works on
  both hosts.
