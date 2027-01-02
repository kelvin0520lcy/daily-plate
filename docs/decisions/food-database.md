# D01: Food database and weights

The offline list grows from 100 to 246 USDA records, 218 prepared dishes, five typical protein powders, and eleven local drinks and breads built from those records. No scan, account or network request is involved.

## Sources

| Foods | Source | Licence |
| --- | --- | --- |
| 246 foods, raw and cooked | USDA FoodData Central, SR Legacy (April 2018) | CC0 |
| Whey, whey isolate, casein, soy and plant protein powder | USDA FoodData Central, branded foods (29 October 2026) | CC0 |
| 122 prepared dishes, by the serving | USDA survey foods, FNDDS 2021-2023 (October 2024) | CC0 |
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

Build 35 found nothing for 123 of 175 everyday foods, including char siew pau. Search now covers 218 more dishes. 122 are USDA survey records under the names used here. The other 96 are local dishes the survey lacks, worked out from USDA ingredients. `tools/dishes.txt` lists every record, recipe and serving, and `tools/dishes.py` rebuilds `dishes.json` from the two pinned archives.

The recipes and serving weights are our estimates, not lab results. A test keeps 13 of them within 15% of the calories the Malaysian Food Composition Database gives for the same weight. We used those figures only as a check. Salt varies most between stalls. For a few dishes, such as asam laksa and kolo mee, it was set near the levels Haron et al. measured. The form says when a dish is a recipe and names its main ingredients.

SR Legacy has no palm sugar, belacan or dried shrimp, so brown sugar, salt and prawns stand in. Fresh rambutan and mangosteen are still missing because USDA only has them in syrup.

Names are matched in one spelling, so "char siu bao" finds "char siew pau" and "kuay tiao" finds "kway teow". Plain foods are listed before dishes that contain them. On the photo screen a dish can replace a wrong scan, but a single ingredient cannot.

## Japanese food

Build 47 adds 63 prepared dishes, which makes 281: 128 USDA survey records and 153 recipes. It also adds 20 dishes served on rice, such as gyudon, katsudon and chicken katsu curry. All values still come from the two USDA archives above and are CC0. The recipes and weights are our estimates.

Rice bowls and curries live in `riceBowls.ts` as white rice plus a topping, so the rice can be changed alone. A bowl has 250 g of rice and a curry plate 300 g, the regular sizes at Japanese chains. Stalls in Malaysia may serve less. Every other name for a bowl leads to the same entry, in any word order.

Restaurants' own figures were used only as a check. No values were copied. A test keeps each dish below within 15% of them, using the middle where there are two.

| Per serving | Ours, kcal | Published, kcal |
| --- | --- | --- |
| Gyudon | 641 | 633 [Yoshinoya](https://www.yoshinoya.com/pdf/allergy/), 732 [Sukiya](https://ichioshi.allabout.co.jp/articles/limited/25411) |
| Butadon | 589 | 576 Yoshinoya |
| Oyakodon | 653 | 620 [Nakau](https://ichioshi.allabout.co.jp/articles/common/503635), 648 [Aeon](https://www.aeoneaheart.co.jp/user_images/articles/files/20250401102258.pdf) |
| Katsudon | 781 | 820 Nakau, 832 Aeon |
| Tendon | 689 | 679 Aeon |
| Unadon | 599 | 679 Sukiya |
| Chicken katsu curry | 969 | 1,132 [CoCo Ichibanya](https://ichioshi.allabout.co.jp/articles/limited/25660), 1,103 [Wasabi](https://wasabi.uk.com/wp-content/uploads/2025/04/WAS_Nutritional_Guide_030425v2.pdf) |
| Tonkatsu curry | 1,013 | 1,133 CoCo Ichibanya, 1,160 [Joyfull](https://www.joyfull.co.jp/cal_pdf/cal-20200317.pdf) |
| Udon soup | 324 | 299 Aeon, 318 Nakau (with tempura scraps) |
| Soba soup | 280 | 318 Aeon |
| Nabeyaki udon | 595 | 633 [Fuji](https://www.the-fuji.com/dining/archives/docs/pdf01.pdf) |
| Okonomiyaki | 525 | 518 Aeon |
| Takoyaki, each | 65 | 64 Aeon |

Katsu curry is the least certain. Ours is 12 to 14% below the chains, whose sauce and cutlet are richer. Ramen is between the 463 to 528 kcal Aeon lists and the 698 kcal of USDA's bowl. The other dishes, including onigiri, yakitori, sukiyaki and the sweets, have no close published match and rest on the recipe alone.

Udon soup rose from about 1,110 to 1,810 mg sodium a bowl, because Aeon and Nakau both publish about 2,000 mg. "Japanese curry" no longer finds USDA's general chicken curry with rice.

SR Legacy has no dried nori, mirin, dashi or matcha. Fresh laver, sugar and fish stock stand in for the first three. The matcha latte counts only its milk and sugar.

## Weights

Every nutrient is stored for a known weight and scaled to the amount eaten. That already held for scans, labels, barcodes and saved meals. The typed form scaled correctly on saving but never showed the result, so changing the grams appeared to do nothing. It now shows the nutrients in the amount eaten with every key.

37 foods come in a raw or dry version and a cooked one. The form says which weight the values are for and swaps between them, keeping the grams. 180 g of chicken breast is 297 kcal if weighed cooked and 216 kcal if weighed raw. No cooking yield is guessed. Search lists the cooked version first.

Offline plates list their ingredients so each can be corrected. They used to leave out the parts that carry most of the salt, so laksa had no gravy and nasi lemak no sambal or anchovies. Those parts are now foods of their own, such as Laksa gravy and Coconut rice, and can be searched too. A test keeps six plates within 20% of the published calories and inside the published range for sodium. Nasi lemak sits between two sources that disagree: 459 mg a plate in the Singapore study and about 1,270 mg at the stalls Haron et al. measured.

## Corrections in 0.26.2

A dish changed only when at least two independent sources pointed the same way and our value was outside, or at the edge of, their range. The sources were [Haron et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC9739403/), Yeo et al., KK Women's and Children's Hospital, HealthHub and a study of eight hawker centres.

| Per serving | Before | After |
| --- | --- | --- |
| Char kway teow | 859 kcal, 44 g fat | 796 kcal, 36 g fat |
| Fried rice | 548 kcal | 662 kcal |
| Beef or mutton biryani | 568 kcal, 384 mg sodium | 713 kcal, 855 mg |
| Chicken rice, sodium | 630 mg | 947 mg |
| Mee goreng, sodium | 1,543 mg | 2,101 mg |
| Mee goreng mamak, sodium | 1,457 mg | 1,883 mg |
| Lor mee, sodium | 1,469 mg | 2,165 mg |
| Fish ball noodles, sodium | 1,420 mg | 1,804 mg |
| Mee soup, sodium | 1,378 mg | 1,882 mg |
| Chicken porridge, sodium | 540 mg | 771 mg |
| Fried chicken 90 g, sodium | 145 mg | 419 mg |
| Chicken satay 150 g, sodium | 203 mg | 593 mg |
| Pisang goreng, sodium | 54 mg | 104 mg |

The evidence on char kway teow is split. The hospital found more fat and less carbohydrate than the Singapore study, but all eight hawker centres were below our old calories per 100 g, so the change is moderate. An older test compared it with 230 kcal per 100 g, which mixed the calories of one serving with the weight of another. The study's own figure is 182.

Duck rice, prawn mee, pan mee, char siew rice and the calories in lor mee rest on one source, so they were left alone. So were laksa, roti canai, curry puff, murtabak, kolo mee and asam laksa, which are near or between the sources.

Meals already saved keep their numbers. A favourite saved with an old value opens as the person's own food.

## Naming the source

Search, the food form and the meal details say where each number comes from: "Our recipe", "Similar food from USDA" with the name USDA uses, or "Singapore study, one sample". Editing any nutrient, including filling in an unknown one, removes the label. Changing only the weight keeps it.

## Labels in mL

Open Food Facts gives drinks per 100 mL. The lookup shows mL and asks for the mL drunk, because turning mL into grams needs a density the record lacks. A portion is used only when its unit is known and matches the label. The diary still stores a plain number and no unit, so older builds can read it.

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
