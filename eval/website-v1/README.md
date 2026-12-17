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
