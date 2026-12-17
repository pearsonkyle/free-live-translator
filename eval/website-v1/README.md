# Mo website evaluation

Use an isolated local llama-server with one slot, the shipped decoder and its matching media projector, an 8,192-token context and thinking off. Run once per model and save each result outside this checkout.

```sh
export WEBSITE_BASELINE_URL=http://127.0.0.1:8080/v1
export WEBSITE_MODEL=local
export WEBSITE_BASELINE_OUT="$(mktemp -d)"
npx vitest run tests/ai/websiteBaseline.test.ts tests/ai/tutor.live.test.ts
WEBSITE_ROUTED=1 npx vitest run tests/ai/websiteBaseline.test.ts
```

The first command writes the raw tool contract, first decisions and eight tutoring turns. The second writes routed.json for the application path. Each navigation command is resolved locally and scored against the same argument expectations. The routing benchmark never opens screens or changes records. The assistant store tests verify actual navigation and undo. The tutoring probe runs the app conversation loop with disposable databases and the packaged dictionary.

| Deployed decoder    | Raw first action | With routing | Median raw / routed | Tutor patterns |
| ------------------- | ---------------: | -----------: | ------------------: | -------------: |
| LFM3 Omni 2B IQ4_XS |             8/16 |        14/16 |      1,755 / 865 ms |            6/8 |
| Gemma 4 E2B IQ4_XS  |            15/16 |        16/16 |    7,147 / 1,281 ms |            7/8 |

These are development probes on one Mac under varying training load. They measure the first response or local decision, excluding navigation, subsequent tool execution and rendering. Timing differences cannot establish a production speedup. The strict first-action check rejects extra arguments even if the app can handle them. For instance, the lesson handler accepts an explicit next alias. The tutor checks are pattern matches. Inspect the actual responses for mistakes such as swapped ownership or an invented age. These examples informed routing changes and should be supplemented with new blind prompts before release.

Keep these checks separate from the [MCP first-action evaluation](../mcp-v1/) and [multi-step Loop Bench study](https://github.com/pearsonkyle/agent-loop-bench/tree/main/studies/mo-translator).
