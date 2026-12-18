# Free Live Translator · MCP v1

Each row of [cases.json](cases.json) contains a stable ID, prompt language, synthetic learner message, expected tool and required argument values. In `complete-v2`, a null tool requires a standalone Chinese greeting and a normal stop. A truncated tool proposal fails even when its arguments parse. The per-row `legacyPass` preserves the old substring and schema check for comparison. Run the deployed control and candidate together under the same scoring version. All other cases require exactly one call, strict schema validation and exact matches for the listed fields. Optional schema fields may vary. This measures the first decision only. No learner account or live MCP tool is touched.

Run from the [translator repository](https://github.com/pearsonkyle/learn-chinese-for-free) with a local OpenAI-compatible server. The run exports the real system prompt and tools to contract.json and the decisions to results.json.

```sh
mkdir -p /tmp/mo-eval
MCP_BASELINE_MODEL=local MCP_BASELINE_URL=http://127.0.0.1:8080/v1 MCP_BASELINE_OUT=/tmp/mo-eval npx vitest run tests/ai/mcpBaseline.test.ts
node scripts/translator-media-eval.mjs http://127.0.0.1:8080/v1 local /tmp/mo-eval/media.json
```

The optional media smoke test needs ffmpeg, the course assets and a matching projector. Compare the same decoder against both the original and compressed projectors. The keyword checks do not measure word error rate. Freeze these prompts for evaluation and use separate examples for future training.

For a stricter audio check, compare all 18 recorded Mandarin lines to the app's Simplified Chinese scripts. Exact matches ignore whitespace and punctuation. Homophones, changes of script, Arabic numerals in place of Chinese numerals and omitted particles all count as differences. The transcripts measure recognition on these recordings only. They cannot assess the quality of a synthesized voice.

```sh
node scripts/translator-media-eval.mjs http://127.0.0.1:8080/v1 local /tmp/mo-eval/lines.json --transcripts
```

Before a release, check the public model filenames, byte counts and SHA-256 values against the pinned Hugging Face revisions. This opt-in check retrieves only the small Git LFS pointers.

```sh
VERIFY_MODEL_PINS=1 npx vitest run tests/ai/browser.test.ts
```
