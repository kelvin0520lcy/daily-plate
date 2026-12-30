# Phase 16 · Serving references and meal review

Q02 and S04. No new permissions, dependency, model call, backend change or database migration. Corrections remain drafts until confirmation.

## Local weights

Compare the [2019 eight-location measurements, Table 2](https://doi.org/10.31246/mjn-2018-0113) with the existing [Singapore samples](phase-7.md). Run `npm run eval:portions` for the four matched dishes. For each of eight sites, predict that serving from the median of the other seven and the prior sample. Mean absolute errors in grams are shown below.

| Dish | Prior | Candidate | Reference used |
| --- | ---: | ---: | ---: |
| Char kway teow | 98.63 | 56.13 | 458 g |
| Fried carrot cake | 58.50 | 44.56 | 310 g |
| Roasted chicken rice | 33.25 | 34.69 | 285 g retained |
| Laksa | 59.88 | 66.13 | 577 g retained |

Adopt the pooled median only for the first two dishes. This selection used the results. Do not claim held-out accuracy. Roasted chicken with chilli differs across stalls. Do not transfer this reference to steamed chicken. Offline estimates require a known recipe. A portion reference alone does not add one. A clear single plate from GPT receives the existing bounded 25% adjustment toward the reference. A size qualifier, ambiguous recipe, or extreme weight prevents it.

## Oil and sauce

[USDA SR Legacy household measures](phase-11.md) for canola oil (172336) give 4.5 g per teaspoon and 14 g per tablespoon. Tamari (174278) gives 6 g and 18 g. Use as proxies only for corresponding standalone ingredients. Preserve original nutrient values. Never infer a spoon from a generic gravy, dark soy, marinade or sambal. Skip ambiguous counts, uncertain items, duplicate matches and large deviations. Explicit spoons take precedence over typical plate scaling. Undo restores the draft and the original photo estimate remains available after an automatic adjustment. Oil absorbed during frying cannot be established from these data.

The 32 weights are published serving masses, without matched photos or measurements of retained oil. The conversion tests are not measurements of absorption. Keep photos paired with edible weights and separately weighed condiments for future independent evaluation.

## Android 0.16.0 · Build 18

Home links the two rings to the daily goals. Text still reports the actual amounts and progress when a ring is full. Partial entries skip their rings. The ingredient list opens one editor at a time. Check the sauce line for sodium and select the amount actually eaten. Tap Undo portions before confirming to discard changes. Currency handling, private account storage, schema 6, backup format and sync remain unchanged. Use a forward update to recover from a failed install. Do not clear storage or uninstall.

Run `npm run check`, SQLCipher, native portable backup, PostgreSQL race and Deno tests. On an isolated Android installation with 240 kcal Toast from build 17, run version, account, phase2, phase3 and portions. On an empty second installation, run diary, phase6, seasoning and local-recipe. If a cold emulator shows an Android System UI timeout, dismiss it and verify that Home is visible before starting the synthetic flow.

### Evidence and limits

Replaying six previously scanned, weighed Nutrition5k plates produced the same draft mean absolute errors as build 17 (37.78 g, 64.35 kcal, 1.45 g protein). The three archived label cases retained the same 20.83 g mean carbohydrate error. These cases remain development data. No new GPT calls were used.

Build 18 retained 240 kcal and 18 g protein after a signed upgrade from build 17. Both cold emulators initially displayed a System UI timeout. Dismissing the system dialog and restarting with the empty test fixtures resolved it. The first spoon assertion also looked below the viewport. Scroll to each editable field before reading it. For the synthetic Hainanese chicken rice plate, 4.5 g of oil and 3 g of soy sauce yield 268.1 mg sodium across all ingredients. This checks the arithmetic for the example only.

## Build 24 follow-up

Using the same 32 weighed local portions, compare the pooled mean against the previous reference and pooled median. Each validation fold excludes that stall. Only fried carrot cake improves over both alternatives, with mean absolute error of 43.31 g versus 44.56 g for the median. Use the rounded pooled mean of 321 g. The small gain is exploratory because model selection reused these cases. No matching photos or true individual weights were supplied. An explicit mass cue now prevents applying a second reference adjustment.
