# Private benchmark protocol

Run `npm run eval:dry` to check synthetic split sizes and reporting. It makes no provider calls. A deliberate six failures test the denominator. These are simulated cases, never pilot results.

Keep a private JSON array outside the repository. Each entry needs a unique pseudonymous `id`, a `family` shared by related recipes and repeated images, a group (`packaged`, `home`, `single`, `mixed`) and split (`dev`, `held`). Call `validate(cases)` before any comparison. Keep weights, reference values, consent and media separately as described in the [pilot protocol](../docs/pilot.md).

Time from the first logging action to visible confirmation. Include corrections and waits. Record elapsed milliseconds, task type, completion, edits, taps, build and device. Count abandonment as an attempt. Never tune against held-out cases.

## Local weighed replay

Run `node --import tsx eval/weighed.mjs private/phase11/cases.json` or pass `-` for stdin. Keep input and output private. No media or account is needed. This development replay is separate from the manifest-controlled 100-case trial.

Provide a nonempty JSON array of unique cases. Each case has a pseudonymous string `id`, a `ref` containing positive edible `grams` and any verified total `energy` (kcal), `protein`, `fat`, `carbs` (g) or `sodium` (mg), and a `result` matching the plate or label response contract. Use null for a failed attempt or missing nutrient. Scale printed values to the independently weighed amount first. For label transcription alone, use the printed basis and identify that limitation in your report. Separate label and photo runs.

The output includes per-case values, eligible counts, mean absolute error, signed bias (prediction minus reference) and worst absolute error. Raw uses the current food resolver before the portion adjustment. Draft includes automatic corrections. Weighed applies the known total proportionally, a diagnostic for recipe error. A total entered as a reference cannot be counted as a successful prediction. Missing or incomplete nutrient totals do not contribute to the corresponding metric. Failed drafts remain in the denominator.

To audit identification independently, an evaluator may add `"identification": "match"`, `"partial"` or `"miss"` alongside the result. Judge the dish against the known identity before looking at grams. A match includes the defining ingredients and preparation, partial credit means the family is right with key details missing, and a miss is a different or unusably generic food. The report counts failed and unreviewed attempts separately, shows drafts within ±20% by mass, and counts those that also match the dish. The 20% band is descriptive. It cannot qualify a release or verify nutrient accuracy. Without grades the previous output is unchanged.

## Fourteen-day review

Run `node eval/pilot.mjs < /path/to/private/trial.json` locally with Node 24.24 or later. No network or diary access is required. Use an external private file. Never include names, account identifiers, photos, free text or credentials. Record the candidate and device conditions separately. The CLI rejects unknown fields and prints aggregate results to standard output.

The input object has two arrays, `days` and `months`. Use one build per report. A build change starts a separate trial. Retain shorter observations separately as incomplete evidence.

- Supply 14 ordered rows, including missed days. A **synthetic** row is `{"day":1,"build":26,"fresh":[18500,null],"manual":[21000],"repeat":[4300],"corrections":1}`. Day numbers run from 1 to 14.
- Use one array entry per logging attempt. Record elapsed whole milliseconds through confirmation, or null if the attempt failed or was abandoned. Use empty arrays for no attempts. An assisted new meal belongs in `fresh`, a saved order in `repeat` and a real manually logged meal in `manual`. Count a fallback once under the path that started it. Exclude timed practice runs. Corrections count confirmed meals adjusted before saving, once per meal.
- Supply one row per Singapore calendar month touched by the trial, in order. Use full monthly costs across all accounts including evaluations, in integer micro-US dollars. Example for an outstanding invoice is `{"gateway":19623,"provider":null}`. Use the reconciled provider amount attributable to the service when known. Investigate discrepancies before release.
- Weekly and total summaries count days with two or more meals as active and zero as missed. Speed uses successful attempts and needs all three paths. Completion rates include failed attempts. A null result means evidence is missing. The report cannot verify consent, identify unreported incidents, assess nutritional accuracy or authorise promotion. Review these separately under the [pilot protocol](../docs/pilot.md).
