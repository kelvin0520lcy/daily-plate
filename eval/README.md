# Private benchmark protocol

Run `npm run eval:dry` to check synthetic split sizes and reporting. It makes no provider calls. A deliberate six failures test the denominator. These are simulated cases, never pilot results.

Keep a private JSON array outside the repository. Each entry needs a unique pseudonymous `id`, a `family` shared by related recipes and repeated images, a group (`packaged`, `home`, `single`, `mixed`) and split (`dev`, `held`). Call `validate(cases)` before any comparison. Keep weights, reference values, consent and media separately as described in the [pilot protocol](../docs/pilot.md).

Time from the first logging action to visible confirmation. Include corrections and waits. Record elapsed milliseconds, task type, completion, edits, taps, build and device. Count abandonment as an attempt. Never tune against held-out cases.

## Local weighed replay

Run `node --import tsx eval/weighed.mjs private/phase11/cases.json` or pass `-` for stdin. Keep input and output private. No media or account is needed. This development replay is separate from the manifest-controlled 100-case trial.

Provide a nonempty JSON array of unique cases. Each case has a pseudonymous string `id`, a `ref` containing positive edible `grams` and any verified total `energy` (kcal), `protein`, `fat`, `carbs` (g) or `sodium` (mg), and a `result` matching the plate or label response contract. Use null for a failed attempt or missing nutrient. Scale printed values to the independently weighed amount first. For label transcription alone, use the printed basis and identify that limitation in your report. Separate label and photo runs.

The output includes per-case values, eligible counts, mean absolute error, signed bias (prediction minus reference) and worst absolute error. Raw uses the current food resolver before the portion adjustment. Draft includes automatic corrections. Weighed applies the known total proportionally, a diagnostic for recipe error. A total entered as a reference cannot be counted as a successful prediction. Missing or incomplete nutrient totals do not contribute to the corresponding metric. Failed drafts remain in the denominator.
