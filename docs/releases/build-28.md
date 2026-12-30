# Phase 20 · Daily Plate 0.22.0 · Android Build 28

**Decision — private testing only.** The diary, reference lookup and correction paths are useful now. Automatic dish identification still fails too often on the new Southeast Asian photos to present it as reliable. Keep confirmation mandatory. [Pilot and qualification criteria](../pilot.md) remain open. This branch includes [Build 27](build-27.md). No production promotion, backend deployment, new runtime permissions, model change, schema change or quota increase.

## Test the upgrade

1. Make an encrypted backup in **Settings → Backup & restore** and keep its passphrase separately. Install the ARM64 test APK over the existing test app. Check **Settings** for 0.22.0 · Build 28 and check a previous meal. If the signature fails, leave the installation intact. Uninstalling can remove the diary key. For rollback use a same-signed forward fix or verify the encrypted backup on a separate compatible installation.
2. With automatic analysis off, type **mee rebus** before taking a photo. The reference is 582 g. Tap **½ serving** twice. The result stays 291 g and 585 mg sodium. Cancel to discard it.
3. Try **pisang goreng** from the gallery. The Malaysian example is one 65 g piece. If you took a photo of two pieces, choose **2 servings**. A sample cannot determine the size in the image.
4. If a supported name conflicts with GPT, use the offered replacement only if it fits. This discards the guessed recipe, edits and markers. It keeps the price and image. A counted satay scan may offer a separate chicken-only adjustment. Check the meat and count first. Sides may be missing. **Undo portions** restores the satay draft. Confirm once, then reopen the meal without rescanning.

## Why these changes

[Singapore participants evaluating eTRIP](https://www.jmir.org/2024/1/e46036/) valued quick photo entry and a straightforward interface. A [Malaysian mobile-diary pilot](https://www.mdpi.com/2072-6643/9/1/62) described usability and technical friction. These studies inform design choices, not measured preferences of Daily Plate users. Keep the existing navigation. Offer one relevant correction, suppress duplicate recipe names and retain familiar portion controls. No extra daily questionnaire or mandatory input.

## New paired photographs

Source — Indonesia Ministry of Health, [Buku Foto Makanan](https://eprints.poltekkesadisutjipto.ac.id/id/eprint/1911/). One caption-free crop per listed PDF page, padded square. No printed answer weights, hints, personal recipes or retries. Visible rulers and artificial backgrounds on some pages limit generalisation. The targets are the atlas serving annotations, including component sums where shown. No new meals were weighed in person.

The hosted testing service returned 12 editable drafts from 12 attempts. Quota usage rose from 8 to 20 of 60. The private session was closed. The model did not receive the reference weights. Exact provider spend was not reconciled. The offline Android classifier had **0/12** exact first choices. The app does not apply unsupported names as recipes.

| PDF page | Food | Reference g | GPT g | Review | What the scan found |
| ---: | --- | ---: | ---: | --- | --- |
| 24 | Nasi tim ayam | 240 | 205 | Partial | Rice, unresolved topping |
| 211 | Pisang goreng | 60 | 80 | Miss | Stuffed pastry |
| 212 | Pisang ijo | 180 | 200 | Miss | Dumplings and crackers |
| 213 | Pisang molen | 40 | 90 | Partial | Fried pastry, missing banana |
| 214 | Kue putri ayu | 25 | 45 | Partial | Ring-shaped sweet, unclear preparation |
| 215 | Roti goreng | 85 | 110 | Partial | Bread-like pastry, incorrect cooking method |
| 216 | Roti manis coklat | 75 | 70 | Partial | Bun, missing chocolate |
| 238 | Bihun goreng | 250 | 280 | Match | Fried vermicelli |
| 240 | Gado-gado | 200 | 345 | Miss | Fried noodles. Only the plate was submitted, excluding the separate spoon |
| 243 | Lontong sayur | 350 | 250 | Miss | Crackers over an unidentified bowl |
| 248 | Sate ayam | 70 | 180 | Partial | Five sticks with sauce, meat unresolved |
| 250 | Sate Padang | 250 | 180 | Partial | Satay, incorrect sauce and missing rice cake |

Raw and automatic draft weights were identical. Mean absolute error **52.5 g**, mean signed error **+17.5 g**, worst **145 g**. Four weights were within 20%. Only the fried vermicelli also matched the dish. Identity grading is my retrospective judgement using the known captions, with no independent second reviewer. These are development examples. The prior six-photo set had different foods, so the two averages cannot establish an improvement. The new photos lack independent calories and protein values. No nutrient accuracy claim follows from weight.

**Assisted replay after seeing errors.** On page 248, confirming five chicken sticks changes meat from 150 g to 75 g and preserves 30 g sauce. Total error falls from 110 g to 35 g. The published portion is 50 g meat and 20 g sauce. The same shortcut would be wrong on page 250. Confirming pisang goreng on page 211 gives 65 g instead of 80 g, reducing error from 20 g to 5 g. Conversely, replacing page 238 with the 170 g sample would increase error from 30 g to 80 g. These are reasons to show the reference and require a choice.

## Food data and safeguards

- [Yeo, Bi, Yeo and Henry, Foods 2021](https://www.mdpi.com/2304-8158/10/7/1659), tables 1–3 and 7–9, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 37 selected dishes. Adaptations include spelling, regional aliases, translated names, converting kJ to kcal and scaling per-100-g macros to grams. Sodium is per sample. Dish names join the tables because row order varies. The source's Lotong is a proxy for the vegetable dish, never plain rice cake. The reference nutrient density remains separate from [pooled stall weights](../phases/phase-16.md).
- Malaysia Ministry of Health, MyFCD 1997, [pisang goreng](https://myfcd.moh.gov.my/myfcd97/index.php/site/detail_product/213023/0/10/-1/0/0/), [fried rice vermicelli](https://myfcd.moh.gov.my/myfcd97/index.php/site/detail_product/221013/0/10/-1/0/0/) and [chicken satay](https://myfcd.moh.gov.my/myfcd97/index.php/site/detail_product/222016/0/10/-1/0/0/). Nutrient values use 100 g of edible food. Household portions differ across stalls. No assumed sauce, cooking oil or hidden sides are added.
- Keep user-specific recipes ahead of study defaults. Do not blend a generic single-plate prior into explicit portions, identifiable sides, packaged foods or duplicate whole-dish entries. Suggestions such as mee bakso and lontong sayur require several clues. A suggestion cannot change a draft without a tap.
- The [weighed replay](../../eval/README.md) now tracks identity separately. Older six regional responses still average 99.7 g absolute error after the prior bowl correction. Six Nutrition5k examples average 37.78 g, 64.35 kcal and 1.45 g protein absolute error. Three package panels still include a carbohydrate error of 60.4 g. Check label columns. The 32 stall weights are serving checks without paired images.

## Release checks

Package `com.kelvinlee10.dailyplate.dev`, ARM64, same test signer as Build 27, Android auto-backup disabled. SHA-256 `77f3f5f8e45701346e74ae90691df632db0d034c4987066cb7b0646ae3553046`. The local build and public evaluation crops stay out of Git.

`npm run check` passed 230 tests across contracts, core, mobile, SQLite, UI, evaluation and gateway suites, plus formatting, boundaries, types and offline replays. Other passes include SQLCipher, Java and Swift archive portability, frozen Deno (17 overlapping tests), PostgreSQL quota races and access isolation, interrupted upload, truncated download and retry.

Updated Expo CLI’s [certificate dependency](https://github.com/advisories/GHSA-j9p8-jr9h-jf4f) to node-forge 1.6.0. The rebuilt APK was byte-identical. The npm production-tree audit still reports two high and 22 moderate entries, including [DOM traversal](https://github.com/advisories/GHSA-f3vc-4w2g-4762) and [CSS selector parsing](https://github.com/advisories/GHSA-4x64-245j-54h4). Forced downgrades of Expo or react-native-svg were avoided. The release source map contains 1,498 modules and none of css-select, css-what, domutils, node-forge, glob or minimatch. Run `node tools/check-release.mjs` after assembling. It checks the generated module list, not every dependency or native binary. Track upstream fixes and re-audit before promotion.

## Android walkthrough and open checks

All 15 Maestro flows passed on two isolated Android emulators in airplane mode. One upgraded a seeded Build 27 diary. The other started fresh. Coverage included sign-in consent, version, entry, editing, deletion, repeats, prices, goals, recipes, calories, protein, camera denial, retake, barcode entry, marker review and persistence, regional samples, household units, seasoning, backup and reset controls. A separate gallery check imported the page 211 photo with camera permission denied. The offline guess was empanada. The tester chose pisang goreng, confirmed once and reopened the labelled meal after a cold start. No live user diary was modified.

The first local check found an unused variable in a private image preparation script. During integration a partially applied lookup change and a test-only inferred type also failed lint and type checks. These were fixed before committing and all checks rerun. No Android assertions were skipped.

Keep the pilot private until an independent weighed qualification set and consented 14-day trial cover [the remaining criteria](../pilot.md). Real camera behaviour in local lighting, physical phone recovery, hosted account deletion and live two-device sync under a poor connection were not requalified in this build. This phase used simulated sync failures and disposable database instances. Test those flows with a dedicated account before a wider release.

[Review just Phase 20](https://github.com/kelvin0520lcy/daily-plate/compare/feature/phase-19-faster-logging-and-portions...feature/phase-20-local-meals-release) · [Previous build](build-27.md)
