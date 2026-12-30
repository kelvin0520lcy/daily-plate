# Phase 11 · Android 0.11.0, build 12

S04 covers editable portions, Q02 covers measured validation and Q03 covers the Android upgrade. No new dependency, permission, database migration, backend change or extra inference request per scan.

## Portion guide

Use **Portion guide** to adjust a supported ingredient. Choose the amount eaten. Changing the amount anchors subsequent serving fractions. This is a local draft until you confirm. Use **Weigh meal** when an actual edible weight is available.

The [April 2018 USDA SR Legacy archive](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip) matched the digest pinned in tools/import-usda.py. The following weights come from food_portion.csv.

| FoodData Central ID | Measure | Edible grams |
| --- | --- | ---: |
| 168878 | White long-grain rice, cooked, cup | 158 |
| 169704 | Brown long-grain rice, cooked, cup | 202 |
| 168914 | Rice noodles, cooked, cup | 176 |
| 168917 | Quinoa, cooked, cup | 185 |
| 171477 | Roasted chicken breast, chopped or diced, cup | 140 |
| 169967 | Boiled broccoli, chopped, half cup | 78 |
| 172187 | Scrambled eggs, cup | 220 |
| 173424 | Hard-boiled egg, large | 50 |
| 173423 | Fried egg, large | 46 |

These are preparation-specific references. Packing, water content and the size of a real bowl vary. A bowl is never treated as a measuring cup.

## Estimate selection

The camera calls photoPortion with the parsed result and the local ingredient list. The model's cup estimate is itself uncertain. Use a matching household weight only for one unambiguous supported ingredient. Skip low confidence matches, ranges, multiple cups of different foods, packaging cues and changes outside 65–150% of the original item mass. These are conservative heuristics. Suppress the regional adjustment whenever a cup cue is present to avoid applying two corrections. The original draft remains available without a second network request.

## Printed servings

The [US Snickers Minis 4.4 oz bag](https://www.snickers.com/products/chocolate/snickers-original-chocolate-minis-size-bars-bag-44-oz-minisfun-size) lists three pieces per 27 g, 130 kcal and 2 g protein. A regression enters that column and selects one piece, resulting in 9 g, 43.3 kcal and 0.7 g protein at display precision. This verifies arithmetic using the manufacturer's label. It does not establish that a different pack or market has that size. Piece counts require equal units and the correct printed column. No optical recognition result is claimed for this fixture.

## Measured development replay

Six authorised live testing scans, one per public overhead RGB photograph from [Nutrition5k, Thames et al., CVPR 2021](https://github.com/google-research-datasets/Nutrition5k). IDs below omit the dish_ prefix. References come from [cafe1 metadata](https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset/metadata/dish_metadata_cafe1.csv). Mass was measured. Nutrient totals are ingredient-based estimates. A reference does not establish exact chemical composition. Four initially selected IDs lacked overhead files and were replaced before scanning. Each available image was encoded as JPEG without reference values or names in the request. All six returned a draft. The test session signed out.

These examples informed the cup rule. Exclude them from held-out testing. The comparison replays the same outputs with no saved foods. Raw uses the current resolver before portion adjustment. Draft includes the new adjustment. Weighed supplies the answer for total mass and scales ingredients in proportion. That diagnostic isolates some remaining recipe error. It does not measure automatic prediction.

| ID and reference | Measured g | Raw g | Draft g | Ref / draft kcal | Ref / draft protein g |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1562862493 scrambled eggs | 134 | 90 | 110 | 198 / 161 | 13.4 / 11.6 |
| 1558459276 white rice | 79 | 210 | 178 | 103 / 223 | 2.1 / 4.5 |
| 1562611522 pizza | 50 | 60 | 60 | 133 / 162 | 5.6 / 6.6 |
| 1558725253 broccoli | 97 | 80 | 80 | 34 / 28 | 2.3 / 1.9 |
| 1558459115 rice, fruit, tomatoes and almonds | 298 | 360 | 342.67 | 272 / 340 | 6.6 / 6.8 |
| 1558549214 rice, potato, spinach, tomatoes and grapes | 361 | 395 | 393 | 239 / 364 | 5.7 / 8.6 |

| Mean absolute error | Weight g | kcal | Protein g | Fat g | Carbs g |
| --- | ---: | ---: | ---: | ---: | ---: |
| Raw | 49.67 | 80.34 | 2.03 | 2.43 | 12.33 |
| Draft | 37.78 | 64.35 | 1.45 | 2.07 | 9.87 |
| Weighed | supplied | 21.17 | 0.63 | 1.38 | 3.97 |

The draft overestimated by an average of 24.11 g and 49.8 kcal. The rice bowl was still 99 g high and included an uncertain sauce absent from the record. The second mixed plate was about 95 kcal high even after supplying its measured weight. The pizza metadata names cheese pizza while the model describes pepperoni. Keep it in the results and treat the recipe comparison cautiously.

A separate desktop LiteRT replay of the six JPEGs with the bundled classifier and 192 px bilinear RGB inputs had zero top suggestions at the automatic 0.4 cutoff. All require manual selection offline. Do not infer general offline recognition coverage from these plates.

Replaying the three earlier [CP Singapore printed panels](phase-7.md) matched the printed 275 g basis in all three and protein in three. Only two energy references were consistent and both matched. Mean absolute carbohydrate error was 20.83 g, dominated by one 60.4 g misread. The existing calorie warning catches this case. These archived results test handling of transcriptions, not new live label recognition. The four regional recipe comparisons still use published weights without paired photos. New weighed hawker meals and independent validation are outstanding.

## Android upgrade

Build 12 is an ARM64 pilot signed with the same certificate as build 11. Back up to trusted storage first. Existing JSON exports are unencrypted and omit photos. Install over the previous pilot. If Android refuses the signature, keep the old installation and check the signing key. Avoid uninstalling, clearing data or downgrading a populated diary. Recover from a regression with a higher build retaining the same signature.

The Android upgrade fixture retained 240 kcal and 18 g protein from 0.10.0. A System UI stall covered the original seed fixture on the disposable emulator. Dismissing the system dialog and rerunning the synthetic seed recovered the test. The offline portion flow selects chicken rice, substitutes half a cup of rice, halves the plate and undoes both edits. Expected displayed masses are 275, 138 and 412 g. Cancel without saving. Use an isolated offline emulator, with no signed-in scan session.

The local checks passed with 123 automated cases, SQLCipher wrong-key recovery and 11 overlapping Deno checks. Physical Android and native iOS behaviour, broader model accuracy and the 14-day pilot remain unverified. No production deployment.
