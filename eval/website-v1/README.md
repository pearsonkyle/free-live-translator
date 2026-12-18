# Mo website evaluation

Use an isolated local llama-server with one slot, the shipped decoder and its matching media projector, an 8,192-token context and thinking off. Run once per model and save each result outside this checkout.

```sh
export WEBSITE_BASELINE_URL=http://127.0.0.1:8080/v1
export WEBSITE_MODEL=local
export WEBSITE_BASELINE_OUT="$(mktemp -d)"
npx vitest run tests/ai/websiteBaseline.test.ts
npx vitest run tests/ai/tutor.live.test.ts
WEBSITE_ROUTED=1 npx vitest run tests/ai/websiteBaseline.test.ts
```

The first two test runs write the raw tool contract, first decisions and eight tutoring turns. The third writes routed.json for the application path. Each navigation command is resolved locally and scored against the same argument expectations. The routing benchmark never opens screens or changes records. The assistant store tests verify actual navigation and undo. The tutoring probe runs the app conversation loop with disposable databases and the packaged dictionary.

New reports use `complete-v2`. A text answer must finish normally and match a complete translation or the requested acknowledgment. The check accepts a limited set of phrasings, so review other valid translations manually. Tool calls must finish without truncation. Each first-decision row includes the provider finish reason and the historical keyword or schema grade as `legacyPass`. Chat and workflow checks also require a normal stop. Rerun both decoders and their deployed controls under the same rules before comparing results.

The table below uses the original scoring rules.

| Deployed decoder    | Raw first action | With routing | Median raw / routed | Tutor patterns |
| ------------------- | ---------------: | -----------: | ------------------: | -------------: |
| LFM3 Omni 2B IQ4_XS |             8/16 |        14/16 |      1,755 / 865 ms |            6/8 |
| Gemma 4 E2B IQ4_XS  |            15/16 |        16/16 |    7,147 / 1,281 ms |            7/8 |

These are development probes on one Mac under varying training load. They measure the first response or local decision, excluding navigation, subsequent tool execution and rendering. Timing differences cannot establish a production speedup. The strict first-action check rejects extra arguments even if the app can handle them. For instance, the lesson handler accepts an explicit next alias. The tutor checks are pattern matches. Inspect the actual responses for mistakes such as swapped ownership or an invented age. These examples informed routing changes and should be supplemented with new blind prompts before release.

Keep these checks separate from the [MCP first-action evaluation](../mcp-v1/) and [multi-step Loop Bench study](https://github.com/pearsonkyle/agent-loop-bench/tree/main/studies/mo-translator).

## Dictionary recovery workflows

Run the following separately for each decoder after the server is ready. Stop training and other benchmarks while measuring. The opt-in suite keeps its output separate from the six original workflows.

```sh
export MO_WORKFLOW_URL="$WEBSITE_BASELINE_URL"
export MO_WORKFLOW_OUT="$(mktemp -d)"
WORKFLOW_ROUTE=1 WORKFLOW_RECOVERY=1 npx vitest run tests/ai/workflows.live.test.ts --maxWorkers=1
```

Inspect the rows in `recovery-workflows.json`. Vitest completion checks that all cases ran. The per-row pass flag separately checks the ordered calls, learner data, reply and whether the model finished without a fallback. The six added scenarios exercise first matches, missing words and explicit alternatives in English and Mandarin. The MCP column uses the MCP tool definitions in the local conversation runner. External clients control their own tool loops.

| IQ4_XS decoder       |   App |   MCP | Dictionary fallbacks | Median per workflow |
| -------------------- | ----: | ----: | -------------------: | ------------------: |
| LFM deployed         | 12/12 | 12/12 |                    0 |            1,474 ms |
| LFM SFT window 252   | 11/12 | 11/12 |                    2 |            1,298 ms |
| Gemma deployed       | 12/12 | 12/12 |                    0 |            1,416 ms |
| Gemma SFT window 276 | 12/12 | 12/12 |                    0 |            1,557 ms |

These single runs used the native 8,192-token server with one model at a time. Both SFT snapshots are from the 256-window diagnostic sweep. The LFM snapshot needed dictionary summaries for 河流 in both paths. The fallback supplied the word, reading and English gloss. These cases helped refine the prompt and detection rules, so treat them as regression tests. They cannot establish blind translation accuracy, browser speed or general loop resistance.

### Bounded conversations

Mo permits up to five model requests per learner turn, including JSON repair attempts. Each request gets at most 768 completion tokens from a shared allowance of 2,048. A failed request or missing usage consumes the full requested allowance. The runner rejects an entire batch if it would exceed eight proposed actions in total. These limits apply to the app runner. Input tokens, provider billing, other MCP clients and new learner turns are separate.

A completed lookup normally ends a repeated search. A successful save changes dictionary membership, so the assistant may check the word again. Test both directions before changing these limits. A model that refuses the second step of a requested lookup and save can have a perfect repeat rate while failing the learner.

### Local curriculum export

Use a private output directory outside the checkout.

```sh
MO_CURRICULUM_OUT=/absolute/private/directory node_modules/.bin/vitest run tests/ai/curriculum.live.test.ts --maxWorkers=1
```

The exporter scripts learner conversations against isolated storage and the app and MCP tool contracts. It verifies the expected results and writes sessions for Quant-Tuner. The development topics are separate from the training topics. These checks validate the examples. They do not measure a model's ability to generate them.

### Stateful conversation checks

```sh
MO_THREAD_URL=http://127.0.0.1:49573/v1 WEBSITE_MODEL=local MO_THREAD_OUT=/absolute/private/threads.json node_modules/.bin/vitest run tests/ai/threads.live.test.ts --maxWorkers=1
```

Set the server and MO_THREAD_CONTEXT to the same capacity. The default test uses 4096. Each surface gets an isolated database. The six questions share that database and the actual generated replies. A step needs the correct ordered requests and effects, final card and note contents, expected answer and a clean stop. Inspect each pass flag. A completed run alone is insufficient. These are development probes with fixed wording. External MCP clients can make different decisions.

### Extended curriculum

First export the basic curriculum and use Quant-Tuner’s academy_readings.py to create verified.json in a separate academy directory. Set MO_ACADEMY=1 and MO_CURRICULUM_OUT to that directory to export the full set. Never append this to the basic corpus because it includes the basic scenarios. The expanded set covers all 10 MCP tools and the 13 default app tools. It excludes the optional HTML playground. The word readings for Cantonese drills must agree with the independent cross-check. Some learner wording was adapted from local Qwen4 paraphrases. Answers come from the tools and scripted checks. No learner logs are required.

### Paired follow-up conversations

Use separate empty output folders for each export. With the environment variable
`MO_CURRICULUM_OUT` set to an absolute private directory, run one command at a time.

```sh
MO_DECISIONS=1 MO_CURRICULUM_OUT=/private/experiment/decisions node_modules/.bin/vitest run tests/ai/curriculum.live.test.ts --maxWorkers=1
MO_BRIDGE=1 MO_CURRICULUM_OUT=/private/experiment/bridge node_modules/.bin/vitest run tests/ai/curriculum.live.test.ts --maxWorkers=1
```

The first export covers 120 terms and five decisions, including switching targets,
looking up a missing word once, saving a reading after a follow-up request and
checking review membership. The second uses distinct words from HSK 1–6 with
one dictionary reading. Each level reserves eight words for development. Both exports
pair English and Simplified Chinese requests on the app and MCP surfaces.

The bridge export also gives identical requests to two profiles. One already
has the review card. The other needs a single write. Profile setup stays out
of the conversation. The exporter runs the real tools with a disposable local
database, checks final notes and cards, and compares calls across languages.
The benchmark cases are independent. Never add benchmark trajectories to training.
