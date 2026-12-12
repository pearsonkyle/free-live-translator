# Hosting notes

Primary host: GitHub Pages at `https://pearsonkyle.github.io/free-live-translator/`.
Optional second host: Cloudflare Pages at `https://free-live-translator.pages.dev/`.
Both deploy from `.github/workflows/deploy.yml` on every push to `main`.

## Cloudflare Pages setup

The `deploy-cloudflare` job is skipped until both repository secrets exist:

1. Cloudflare dashboard → My Profile → API Tokens → Create Token → Create Custom
   Token. Permission: **Account · Cloudflare Pages · Edit**, scoped to your account.
2. Copy the Account ID from the Workers & Pages overview.
3. GitHub → Settings → Secrets and variables → Actions → add
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

The job builds with `BASE_PATH=/`, creates the `free-live-translator` Pages
project if it does not exist, and deploys `dist/`. Cloudflare honours
`public/_headers`, so the site there is cross-origin isolated.

## Base path

GitHub Pages serves project sites under `/<repo>/`; Cloudflare serves from `/`.
`BASE_PATH` in `src/config/pwa.ts` is the single source of truth (default
`/free-live-translator/`, override with the `BASE_PATH` env var at build time);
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

GitHub blocks files over 100 MB in git, GitHub Pages caps a site at about 1 GB,
and Cloudflare Pages caps a single file at 25 MiB. The SenseVoice model package
is 240 MB, so it is never committed:

- `npm run models` (`scripts/fetch-models.mjs`) downloads the pinned sherpa-onnx
  release, verifies its SHA-256, and writes `public/sherpa/`: the runtime, the
  model package split into 20 MiB parts, and a `manifest.json` with the size and
  SHA-256 of every file.
- The deploy workflow runs it before `npm run build` and caches the download.
- In the app, the speech worker fetches the parts, verifies each hash, stores
  them in the Cache API (`sherpa-models-v1`) and joins them in memory. Later
  starts read from the cache and work offline.
- Downloads resume. Each finished part stays in the cache, so a failed load
  only fetches the parts it is missing. A part that is cut off keeps its bytes:
  the retry asks for the rest with `Range` and `If-Range` (the part's ETag), and
  the bytes received so far are written to the cache as `<part>?partial` every
  4 MiB and when an attempt fails, so a new load after closing the app also
  continues. If the server sends the whole file instead of a range, or the
  joined bytes fail the SHA-256 check (for example after a new model was
  deployed), the part starts again from zero. A part gives up only after three
  attempts in a row that bring no new bytes. GitHub Pages and Cloudflare Pages
  both answer range requests for these static files.

Git LFS is not served by Pages, so it is not an option.

The translation model follows the same pattern under `public/mt/`
(`scripts/fetch-mt-model.mjs`): the pinned `Xenova/opus-mt-zh-en` files, the pinned
`Xenova/opus-mt-en-zh` files (English to Chinese for typed text, downloaded by
the browser only on first use) and the
ONNX Runtime WebAssembly binary from `node_modules`, with files over 20 MiB
split into `.partNNN` pieces. transformers.js is given a custom `fetch`
(`src/mt/modelFetch.ts`) that only serves files listed in that manifest, so it
cannot contact Hugging Face or a CDN at runtime.

## Your own AI on a static host

Everything AI-related works on GitHub Pages, because it all runs in the browser:
the helper, notes, exercises, Chat freely and the in-browser models. Details are
in [ai.md](ai.md). Things to know about Pages:

- **In-browser models** download from huggingface.co at run time, after the
  learner agrees. The files are pinned to a revision and SHA-256, never stored
  in the repository, and do not count towards the Pages size limit.
- **One thread.** Without cross-origin isolation (above) wllama runs on one
  CPU thread. It is slower than on Cloudflare Pages, but it works.
- **Model servers on the learner's network.** The site is https, so a plain
  http server on another computer is blocked as mixed content. Exceptions:
  `localhost`, and Chrome's local network access prompt for private addresses.
  The ways round it are `tailscale serve` (an https address) or running the app
  locally. Settings → AI explains this when a connection test fails.
- **The app's content security policy** (`index.html`) allows frames only from
  youtube-nocookie.com. That is what keeps the model's sealed interactive pages
  from loading other sites. Keep it when changing hosts.
- **The MCP server** is not part of the site; it runs on the learner's computer
  from a checkout (`mcp/README.md`).
