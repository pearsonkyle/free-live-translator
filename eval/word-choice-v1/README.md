# Mandarin word-choice follow-ups

The in-browser assistant can answer narrow follow-ups such as “Which of those words means Saturn? Give only the word and pinyin.” It takes the two terms from the learner's last one or two questions. It sends the model the two dictionary entries and the new request, with tools turned off for that turn. The full conversation stays in local history. A missing entry, multiple readings, a shared meaning or a topic change leaves the normal route in place.

## Paired native check

Run the two paths against the same local server. Set MO_CHOICE_URL to its OpenAI-compatible v1 endpoint, WEBSITE_MODEL to its model alias and WEBSITE_BASELINE_OUT to an existing folder outside the checkout. Run `npx vitest run tests/ai/wordChoice.live.test.ts`. The test writes choice.json with both replies, model rounds and elapsed milliseconds. No transcripts from real learners are used.

Eight fixed histories introduce two words. The follow-up asks for one of the words by meaning. The target position varies. Both paths use the same request, a temperature of zero, seed 42 and an 8K context with thinking disabled. The ordinary path includes the app tool catalog. The focused path uses the offline dictionary and no tools. The order alternates by question. A pass requires the requested word with correct tone-marked pinyin and no extra prose. Grading ignores capitalization, spaces, parentheses, asterisks and periods.

| Decoder                    | Ordinary | Focused | Median ms, ordinary / focused | Model rounds, ordinary / focused |
| -------------------------- | -------: | ------: | ----------------------------: | -------------------------------: |
| LFM deployed               |      3/8 |     8/8 |                  1773.5 / 876 |                           12 / 8 |
| Gemma deployed             |      0/8 |     8/8 |                 3427 / 1013.5 |                           16 / 8 |
| LFM window 112, verbatim   |      3/8 |     8/8 |                    1041 / 858 |                            8 / 8 |
| Gemma window 112, verbatim |      0/8 |     8/8 |                  3653 / 841.5 |                           15 / 8 |

The ordinary Gemma replies often identified the word correctly but included extra text. LFM sometimes gave incorrect readings. The [paired model study](https://github.com/pearsonkyle/agent-loop-bench/tree/f82310e/studies/mo-translator) records the deployed and trial weight hashes. Single runs on a training machine do not predict browser latency. This measures a narrow app behavior with the core dictionary. It cannot establish general multilingual proficiency, speech accuracy or improvement in the underlying models. The regular tutor and Loop Bench scores remain separate.
