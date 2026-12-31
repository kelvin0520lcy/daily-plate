# D01: Food database and weights

The offline list grows from 100 to 246 USDA records, 218 prepared dishes, five typical protein powders, and eleven local drinks and breads built from those records. No scan, account or network request is involved.

## Sources

| Foods | Source | Licence |
| --- | --- | --- |
| 246 foods, raw and cooked | USDA FoodData Central, SR Legacy (April 2018) | CC0 |
| Whey, whey isolate, casein, soy and plant protein powder | USDA FoodData Central, branded foods (29 October 2026) | CC0 |
| 123 prepared dishes, by the serving | USDA survey foods, FNDDS 2021-2023 (October 2024) | CC0 |
| Weight of one roti canai, 84 g | Haron et al., Foods 2022, 11, 3791 | CC BY 4.0 |

Both USDA archives are pinned by SHA-256. `tools/import-usda.py` and `tools/protein-powders.py` rebuild `usda.json` and `powders.json` from them. The first 100 records are unchanged, so existing meals keep their source.

MyFCD and the Singapore health board publish closer matches for some local dishes, but neither states a licence that clearly allows copying values into a public repository. Open Food Facts uses a share-alike licence. None of the three was imported.

## Protein powder

The reviewed USDA records have no plain casein or pea powder, and the one called whey isolate is only 58% protein. The powder values are therefore the middle of what brands print. Each brand counts once, however many flavours it sells. Mixed powders, mass gainers and labels whose calories don't match their nutrients are left out.

| Per 100 g | Brands | Protein g | Range across brands | Scoop g |
| --- | --- | --- | --- | --- |
| Whey | 59 | 70.0 | 56 to 77 | 32 |
| Whey isolate | 37 | 78.1 | 50 to 86 | 32 |
| Casein | 5 | 76.9 | 47 to 79 | 33 |
| Soy | 8 | 70.8 | 33 to 84 | 33 |
| Plant | 102 | 58.3 | 45 to 74 | 33 |

The range leaves out the lowest and highest tenth where there are enough brands. These are mostly American labels. The app shows the range and points to the barcode or label. Editing any value turns the entry into the person's own food.

## Prepared dishes

Build 35 found nothing for 123 of 175 everyday foods, including char siew pau. Search now covers 218 more dishes. 123 are USDA survey records under the names used here. The other 95 are local dishes the survey lacks, worked out from USDA ingredients. `tools/dishes.txt` lists every record, recipe and serving, and `tools/dishes.py` rebuilds `dishes.json` from the two pinned archives.

The recipes and serving weights are our estimates, not lab results. A test keeps 13 of them within 15% of the calories the Malaysian Food Composition Database gives for the same weight. We used those figures only as a check. Salt varies most between stalls. For a few dishes, such as asam laksa and kolo mee, it was set near the levels Haron et al. measured. The form says when a dish is a recipe and names its main ingredients.

SR Legacy has no palm sugar, belacan or dried shrimp, so brown sugar, salt and prawns stand in. Fresh rambutan and mangosteen are still missing because USDA only has them in syrup.

Names are matched in one spelling, so "char siu bao" finds "char siew pau" and "kuay tiao" finds "kway teow". Plain foods are listed before dishes that contain them. On the photo screen a dish can replace a wrong scan, but a single ingredient cannot.

## Weights

Every nutrient is stored for a known weight and scaled to the amount eaten. That already held for scans, labels, barcodes and saved meals. The typed form scaled correctly on saving but never showed the result, so changing the grams appeared to do nothing. It now shows the nutrients in the amount eaten with every key.

37 foods come in a raw or dry version and a cooked one. The form says which weight the values are for and swaps between them, keeping the grams. 180 g of chicken breast is 297 kcal if weighed cooked and 216 kcal if weighed raw. No cooking yield is guessed. Search lists the cooked version first.

Offline plates list their ingredients so each can be corrected. They used to leave out the parts that carry most of the salt, so laksa had no gravy and nasi lemak no sambal or anchovies. Those parts are now foods of their own, such as Laksa gravy and Coconut rice, and can be searched too. A test keeps six plates within 20% of the published calories and inside the published range for sodium. Nasi lemak sits between two sources that disagree: 459 mg a plate in the Singapore study and about 1,270 mg at the stalls Haron et al. measured.

Kopi and teh are recipes from coffee or tea, milk and sugar, sized for a 250 ml cup. Their weights are estimates and can be edited. Roti canai uses a USDA paratha made with wholemeal flour, the closest record available.

## Scanned foods keep the AI's numbers

We replayed saved answers from four benchmark runs on the weighed Nutrition5k plates, with no new scans. Portion weights were corrected first, so only the nutrient values differ. In 85 answers at least one plainly prepared food had an exact match. Mean absolute error per plate:

| | AI values | Database values |
| --- | --- | --- |
| Energy, kcal | 69.0 | 66.9 |
| Protein, g | 5.6 | 5.6 |
| Carbohydrate, g | 6.4 | 6.6 |
| Fat, g | 6.5 | 6.2 |

The differences are too small to act on. The 85 answers repeat the same plates across runs, so they count for less than 85 separate meals. Calories also came out 18 kcal low on average instead of 10, probably because a plain record leaves out the oil or dressing. The existing narrow rules for swapping in a USDA record stay as they are. Someone who picks a match by hand still gets the database values. The dataset has no sodium, so this says nothing about sodium.

## Compatibility

The stored format is unchanged and needs no migration. Dishes are saved without a source, like a food typed by hand, so older builds can read them. Builds up to 34 accept only the first 100 records, so they reject a backup or synced meal that uses a new one. Update every device before syncing.
