# PLAN: Offline Chinese → English live translator (iOS PWA)

Paste this file into the repo root and start the session with:
"Read PLAN.md and begin Phase 0. Stop at each decision gate and report."

## 1. Goal

A React + Vite web app, installable to the iPhone home screen, that:

- Listens on the phone mic and shows near-real-time English translation of spoken Chinese.
- Auto-detects Mandarin vs Cantonese per utterance and labels it.
- Tracks up to four speakers, each with its own colour/label.
- Runs fully offline after a one-time model download.

Target: iOS 26+ Safari, installed via Share → Add to Home Screen. Desktop Chrome is the dev target only.

## 2. Honest constraints (read before designing)

- **One mic, four speakers = diarization, not separate channels.** Speakers are told apart by voiceprint. Expect mistakes with similar voices, overlap, and noise. Optional per-speaker enrolment (section 5) improves this a lot.
- **"Real time" means per-utterance.** Text appears about 1–2 s after a speaker pauses. No word-by-word streaming in v1.
- **Offline Cantonese → English is the weak link.** Small offline translation models are trained on written Mandarin. Colloquial Cantonese will translate noticeably worse than Mandarin. An optional online mode (Phase 6) fixes quality when there is signal.
- **iOS memory is tight.** A tab that uses too much memory is killed and reloaded. Budget: all loaded models together under ~400 MB, everything in Web Workers, one model family loaded at a time where possible.
- **Mic needs HTTPS** and a user tap to start audio.

## 3. Architecture

```
Mic (getUserMedia)
  → AudioWorklet: downmix + resample to 16 kHz mono Float32
  → [ASR worker]  Silero VAD → utterance segments
                  → SenseVoice (ASR + language tag zh / yue / en)
                  → speaker embedding per utterance
  → [main]        online speaker clustering (max 4)
  → [MT worker]   Chinese text → English
  → React UI      transcript rows: speaker · language badge · 中文 · English
```

### Stack choices

| Concern | Choice | Why |
|---|---|---|
| App | React 18+, Vite, TypeScript strict | Requested; types throughout |
| ASR + language ID | sherpa-onnx WebAssembly build with SenseVoice-small int8 (`sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17`) | One model covers Mandarin, Cantonese and English and emits a language tag; non-autoregressive, so fast on CPU/WASM |
| VAD | Silero VAD (bundled in sherpa-onnx) | Cuts audio into utterances |
| Speaker embedding | sherpa-onnx speaker-embedding extractor (3D-Speaker CAM++ or WeSpeaker, small variant) | Same WASM runtime, no second inference stack |
| Translation (offline) | `@huggingface/transformers` with opus-mt-zh-en, q8 ONNX (try `OptimaMT/zh-en`, fall back to `Xenova/opus-mt-zh-en`) | Small, runs on WASM; try WebGPU on iOS 26 behind a feature check |
| Translation (online, optional) | Direct browser call to an LLM/translate API with the user's own key | Much better Cantonese |
| Offline shell | `vite-plugin-pwa` (Workbox) | Precache app shell |
| Model storage | Cache API (or OPFS) + `navigator.storage.persist()` | Survives restarts; home-screen install avoids Safari's 7-day eviction |
| State | Zustand or React context + reducer | Small, testable |
| Tests | Vitest + React Testing Library | Test-first |
| Lint/format | ESLint + Prettier | |

### Things to verify in Phase 1, not assume

- Exact file sizes and current names/versions of the sherpa-onnx WASM artefacts and models.
- Whether the sherpa-onnx WASM JS API exposes SenseVoice's detected language directly; if not, read the tag from the raw output or patch the wrapper.
- Whether the threaded WASM build is needed. Threads require cross-origin isolation (`COOP: same-origin`, `COEP: require-corp`), which rules out plain GitHub Pages. Prefer Cloudflare Pages or Netlify with a `_headers` file; test the single-thread build as fallback.
- SenseVoice writes Cantonese in Chinese characters; check what opus-mt does with them.

## 4. Repo layout

```
src/
  audio/        capture.ts, resampler.worklet.ts
  asr/          asr.worker.ts, sherpa.ts, types.ts
  speakers/     clustering.ts, enrolment.ts
  mt/           mt.worker.ts, offline.ts, online.ts
  models/       manifest.ts, downloader.ts, storage.ts
  state/        store.ts
  ui/           App.tsx, Transcript.tsx, SpeakerChips.tsx,
                ModelManager.tsx, Settings.tsx
  lib/          sanitize.ts, validate.ts
public/
  wasm/         sherpa-onnx wasm + js glue
  _headers      COOP/COEP
tests/          mirrors src/
PLAN.md
```

## 5. Key design details

**Audio.** `AudioContext` created on a tap. iOS gives 44.1/48 kHz; resample to 16 kHz in the worklet. Post 100 ms Float32 chunks to the ASR worker (transfer, don't copy). Request `echoCancellation: false, noiseSuppression: false, autoGainControl: true` and compare against defaults on device. Hold a Screen Wake Lock while listening; re-acquire on `visibilitychange`.

**Segmentation.** VAD min silence ~400 ms, max utterance ~12 s (force a cut so long speech still shows up). Tunable in Settings.

**Language.** Use SenseVoice's tag per utterance: `zh` → "Mandarin", `yue` → "Cantonese", `en` → pass through untranslated. Short utterances (< 1 s) are unreliable: inherit that speaker's previous language.

**Speaker tracking (`clustering.ts`, pure function, heavily unit-tested).**
- L2-normalise each utterance embedding; cosine similarity against up to 4 centroids.
- Above threshold → assign and update centroid (running mean).
- Below threshold and fewer than 4 speakers → new speaker.
- Below threshold and already 4 → assign nearest.
- Utterances under ~1.5 s: assign only, never create or update a centroid.
- Enrolment: tap a speaker chip, they talk for 5 s, centroid is seeded and named. Manual fix: tap a row to reassign; that also updates centroids.

**Translation.** Queue per utterance, in order, with a cancel-stale rule so the UI never falls far behind. Offline engine by default. If online mode is on and `navigator.onLine`, use it and fall back to offline on error/timeout (3 s).

**Model manager.** `manifest.ts` lists each file with URL, byte size, SHA-256. Downloader streams with progress, verifies hash, stores in Cache API, resumes per file. Show total size before download and warn on cellular. Host model files on the app's own origin (no third-party CDN at runtime; also keeps COEP simple and works where Hugging Face is unreachable).

**Security and data rules.**
- Audio and transcripts never leave the device in offline mode.
- API key for online mode lives only in `localStorage`, is sent only from the browser straight to the provider, never to our own host, never logged.
- Render transcript text as React text nodes. Anything that must be HTML goes through DOMPurify (`lib/sanitize.ts`).
- Validate all settings input and every worker message (`lib/validate.ts`).

## 6. Phases

Write tests first in each phase; `npm run test`, `npm run lint`, `npm run build` must pass before a phase is done. Commit per phase. Version in `package.json` follows semver, starting 0.1.0.

**Phase 0 — Scaffold.**
Vite React-TS, strict tsconfig, Vitest + RTL, ESLint/Prettier, vite-plugin-pwa, manifest + icons, `_headers`, deploy pipeline to an HTTPS host. Done when: blank app installs to an iPhone home screen and opens offline.

**Phase 1 — Device spike (riskiest first).**
Throwaway page: mic → worklet → VAD → SenseVoice in a worker, print text + language tag + timings.
Measure on a real iPhone: model load time, real-time factor, peak memory, behaviour after 10 min, standalone (home screen) vs Safari tab.
**Decision gate:** if RTF > 0.5 or the tab gets killed, try single-thread vs threaded build, a smaller model, or (last resort) Whisper-base via transformers.js + WebGPU. Report before continuing.

**Phase 2 — Translation.**
MT worker with opus-mt-zh-en q8; WASM first, WebGPU behind a check. Build a 30-sentence fixture (15 Mandarin, 15 Cantonese) and record output quality in `docs/mt-eval.md`.
**Decision gate:** if Cantonese output is unusable, evaluate (a) a Cantonese→Mandarin normalisation step, (b) NLLB-200-distilled-600M with `yue_Hant` if memory allows, (c) shipping Cantonese as "online mode recommended".

**Phase 3 — Speakers.**
`clustering.ts` with tests on synthetic embeddings (two/four clusters, short-utterance rule, cap at four). Then wire the embedding extractor, enrolment, and manual reassignment. Tune the threshold on recordings from the actual phone.

**Phase 4 — UI.**
Single screen, portrait, large type: Start/Stop, four speaker chips (colour, name, enrol), auto-scrolling transcript with language badge, Chinese small and English large, status line (listening / transcribing / model missing). Respect safe-area insets and Dynamic Type. Settings sheet.

**Phase 5 — Offline hardening.**
Model manager screen, hashed downloads, `storage.persist()`, storage estimate, "ready for offline" indicator, first-run install guide for Add to Home Screen. Test: airplane mode, cold start from home screen, full session.

**Phase 6 — Online boost (optional).**
Settings: provider, key (localStorage only), toggle. Direct fetch from browser, timeout, fallback to offline.

**Phase 7 — Polish.**
Wake lock, interruption recovery (phone call, backgrounding, route change), export transcript (.txt/.json via share sheet), clear session, error boundaries, tag v1.0.0.

## 7. Test plan

- Unit: clustering, language-label rules, utterance queue ordering, manifest/hash verification, input validation, sanitiser.
- Worker contract tests with mocked sherpa/transformers modules.
- Component tests: transcript rendering, speaker reassignment, model-manager states.
- Fixture audio (short zh / yue / en WAVs) run through the real pipeline in a desktop-browser integration test (Playwright, optional).
- Manual device checklist in `docs/device-checklist.md`: install, offline cold start, 30-min session, memory kill recovery, interruption recovery.

## 8. Open questions for the owner

1. Minimum iPhone model and iOS version to support?
2. Is an optional online mode acceptable, and with which provider?
3. Traditional or Simplified characters for the Chinese line?
4. Should transcripts be saved between sessions (IndexedDB) or cleared on close?
5. Where will it be hosted (must allow custom headers and large static files)?
