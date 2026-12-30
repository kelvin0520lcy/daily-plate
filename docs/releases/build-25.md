# Daily Plate 0.19.0 · Android pilot

This build covers S04 (analysis), Q02 (measured comparisons) and Q03 (Android checks). Q02 remains open. The camera can produce a plausible total for the wrong food.

## Review on a phone

1. Make an encrypted backup under **Settings → Backup & restore**. Install over Build 24 and check **Settings** for 0.19.0 · Build 25. If Android rejects the update, keep the old installation and check the package and signing certificate.
2. Open the centre camera. If the dish is familiar, enter its name first. With automatic analysis on, each photo and optional name goes to the testing service. Check the dish name and the visible ingredients before accepting the numbers.
3. Tap a label for the full name and nutrition. Move or hide a misplaced pin. A label with no line has no supported position. Serving shortcuts change all contributions.
4. For the wrong dish, open **Adjust ingredients & price → Change dish**. Choosing a local recipe or saved meal replaces the food estimates, edits and pins. Price and the photo preference survive. The new serving is a local reference. No new image is sent. For a missing recipe, use **Enter manually**.
5. Confirm with **Keep photo with meal** enabled. Reopen the meal offline. Review the saved thumbnail and labels or expand **Ingredient details**. A retake or cancellation must leave the diary untouched.
6. **Meals** repeats a saved order. **Progress** opens a day from its chart and omits the empty totals table for weeks without entries. **Settings → Backup & restore → More data options** contains unencrypted exports, JSON restore and device reset.

The design follows [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) and [Android touch target guidance](https://developer.android.com/guide/topics/ui/accessibility/apps). Serving controls, partial data, high sodium warnings, photo consent and confirmation stay visible. The shared disclosure announces its expanded state and has a minimum 48 dp touch height. Inputs with invalid values and unfinished weighing stay open. The new layout has been reviewed on emulators. No participant usability study was run.

## Scan compatibility

The testing scan function is revision 9. Keep JWT verification and the existing quota settings. The TypeScript entry point imports the shared contract. When deploying flat files include index.ts, deno.json, gateway.ts, provider.ts, separate.ts and the shared contract as contracts.ts with the two contract imports adjusted. Compare deployed sources with the branch. No production deployment, data migration, extra native dependency, device permission or budget change.

On a plate request with details 2, points 1 and regions 1, GPT describes a short continuous visible strip for each ingredient in whole-image percentages. The function allocates the least movable items first and tests positions along the same strip. When there is no supported place, return a null point. The phone still runs its existing visual checks on supported food types. A user can adjust an estimate manually. This is sparse localization, without a trained pixel mask for every ingredient. The strip stays inside the function. Confirmed points follow the existing [labelled photo storage decision](../decisions/labelled-photos.md).

Older clients keep the previous point or text response. An older server ignores the regions header. For service recovery, restore the previous compatible revision 7 sources from commit 333bd0e with JWT verification enabled. Skip revision 8, which lost the coordinate instruction when joining a schema object into the text. New tests inspect the outgoing text, the single-call guarantee, hidden ingredients and all 256 visibility patterns of four synthetic overlapping pairs. A string-only type check guards prompt construction.

## Weighed regional photo checks

The source is the Indonesian Ministry of Health’s [Buku Foto Makanan (2014)](https://eprints.poltekkesadisutjipto.ac.id/id/eprint/1911/). Use the six atlas entries below, identified by figure and 1-based PDF page. These are published cooked edible portions from Indonesia. The Singapore stall comparisons in `eval/stalls.mjs` have weights but no matching photographs.

Remove all text and portion captions. Keep the complete food area, pad the frame to a square and resize to 960 × 960. Send one photo without a hint per case and no personal history. Compare summed edible grams on the initial draft before confirmation with the printed reference. Never substitute the reference into the draft or count a manual correction as recognition. Use `node --import tsx eval/weighed.mjs private/p19/v8/cases.json` or the equivalent v9 file in this local workspace. For another machine follow [the private replay protocol](../../eval/README.md). No media, account data or model payloads are in source control.

| Figure · PDF page | Dish | Reference g | Revision 8 raw and draft g | Error g | Model description |
| --- | --- | ---: | ---: | ---: | --- |
| F.7 · 239 | Bubur ayam | 300 | 300 | 0 | Coconut rice bowl |
| F.9 · 241 | Ketupat tahu / doclang | 400 | 350 | −50 | Savoury snack plate |
| F.10 · 242 | Kuetiaw goreng | 275 | 300 | +25 | Stir-fried flat noodles |
| F.12 · 244 | Mie bakso | 400 | 450 | +50 | Braised pork noodle soup |
| F.13 · 245 | Mie goreng | 300 | 350 | +50 | Stir-fried noodles |
| F.20 · 252 | Soto mie | 250 | 350 | +100 | Mixed seafood noodles |

- **Revision 8, six results.** Mean absolute error 45.8 g, signed bias +29.2 g and worst absolute error 100 g. Only one of 24 items returned a point, on the background. The gram match on F.7 conceals an incorrect identification. This baseline predates the prompt fix.
- **Revision 9, one result.** F.7 yielded four distinct coordinates but identified cereal with milk or yogurt, 203 g against 300 g. The other five have no result after the daily limit. The gateway rejected the next reservation and the client cached the limit. The corrected version has insufficient evidence for an accuracy claim. The seven calls together accounted for about US$0.025 in the pilot ledger.
- **Offline Android.** A separate harness used the same six image inputs, native classifier and empty recipe history. No top prediction met both the confidence cutoff and local nutrition lookup. This is zero automatic portions, not six zero-gram meals.
- **Other replays.** Six archived Nutrition5k cases gave mean absolute errors of 37.8 g, 64.4 kcal and 1.45 g protein. Three archived label cases gave 2.7 mg mean sodium error and 20.8 g mean carbohydrate error, including one 60.4 g miss. See [the original comparisons](../phases/phase-11.md). These checks use saved responses.

No per-ingredient weighed breakdown or ground-truth masks were available. Further validation needs the remaining five repeat scans after quota renewal and new weighed Singapore photos with annotated ingredients. Keep repeated images out of a blind test set. No portion coefficients were fitted to these examples.

## Verification and recovery

- Run `npm run check` at the root. Build 25 passed 202 tests plus lint, boundaries, type checks and the offline evaluations. The frozen Deno check and 17 Deno tests also passed. Repeated runtime tests overlap with the Node suite.
- SQLCipher rejected a wrong key and reopened with the correct key. The native backup check, local PostgreSQL identity and quota race tests and interrupted-network replay passed. Live two-account sync and an iOS device were outside this run.
- Android testing used two temporary PlateTest emulators with synthetic diaries. On one, install Build 24 and confirm a 60 g Toast meal with a 40 g basis, 160 kcal and 12 g protein per basis. Install Build 25 in place. Run version, account, phase2, phase3, portions and no-camera flows from `.maestro`. The other starts empty and runs diary, photo-review, phase6, seasoning and local-recipe in order. Use `maestro --device DEVICE_ID test .maestro/FLOW.yaml` for each. The offline camera scene tests UI and retention only.
- The Build 25 arm64 test APK uses the Build 24 signing identity and the standard Expo Router entry. SHA-256 is `a5a234052c3fb61edd6deea73c511e92d01755dafb2ca7cd43b2a1d8562ec362`. Keep this binary, session details and photo fixtures out of git. The private harness used for classification and saved-scan previews is excluded from the installable app.
