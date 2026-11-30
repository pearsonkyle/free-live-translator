# Phase 1: device spike

A test page at `#spike` ("Open speech test" on the home screen) runs
mic → AudioWorklet (16 kHz mono) → worker (Silero VAD → SenseVoice) and shows
text, language tag and timings. "Copy report" produces a text summary.

## Verified so far (desktop, not iPhone)

Checked on 2026-11-30 against sherpa-onnx release files and in headless Chrome
with the model's own zh / yue / en test recordings as a fake microphone.

| Question from PLAN.md section 3      | Finding                                                                                                                                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Artefact names and sizes             | `sherpa-onnx-wasm-simd-<ver>-vad-asr-zh_en_ja_ko_cantonese-sense_voice_small.tar.bz2`: 166 MB download; `.wasm` 11.5 MB; data package 240 MB (SenseVoice int8 228 MB + Silero VAD 0.6 MB + tokens 0.3 MB). |
| Does the JS API expose the language? | Yes. `getResult()` returns JSON with `lang` as `<                                                                                                                                                          | zh  | >`, `< | yue | >`, `< | en  | >`; no patching needed. |
| Is the threaded build needed?        | Not on desktop. The single-thread build decoded at RTF 0.20 to 0.24 in Chrome on a server CPU. iPhone numbers are still to be measured.                                                                    |
| Which builds are single-threaded?    | 1.12.20 is. 1.13.2 is built with pthreads and requires `SharedArrayBuffer`, so it cannot run on GitHub Pages. Versions in between were not checked. The app pins 1.12.20.                                  |
| Cantonese script                     | SenseVoice wrote Cantonese in Simplified characters with Cantonese-specific words (呢, 唔, 嘅). What opus-mt does with them is a Phase 2 question.                                                         |

Memory, the main risk for iOS:

- The WebAssembly heap is a fixed 512 MB (`INITIAL_MEMORY` in the upstream build).
- While loading there is also a 240 MB copy of the model package in JS memory.
  The worker deletes it from the in-memory filesystem once the models are
  loaded, so steady state should be the heap alone.
- Peak during load is therefore up to roughly 750 MB of address space. PLAN.md
  budgets about 400 MB, so a memory kill on load is plausible on iPhone.

## Device checklist (iPhone)

Run each step in Safari and again from the home-screen icon, then send both reports.

1. Open the site on Wi-Fi, tap **Open speech test**, then **Load speech model**.
   Note whether the page reloads by itself during the download or start-up.
2. Tap **Start listening**, allow the microphone, and speak or play Mandarin and
   Cantonese audio. Check the text and the Mandarin / Cantonese badge.
3. Leave it listening for 10 minutes with speech every so often.
4. Tap **Stop**, then **Copy report**, and paste the report into the project thread.
5. Close the app fully, turn on airplane mode, reopen, and load the model again.
   It should load from cache without a download.
6. If the app ever restarts by itself, reopen the speech test: it shows a
   warning with how long the previous session lasted. Include that in the report.

## Decision gate

Continue to Phase 2 if mean RTF is at most 0.5 and the app is not killed.
Otherwise, in this order: try the threaded build (needs cross-origin isolation,
so Cloudflare Pages or a service-worker header shim), a smaller model, or
Whisper-base through transformers.js with WebGPU.
