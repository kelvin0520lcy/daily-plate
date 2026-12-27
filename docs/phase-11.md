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
