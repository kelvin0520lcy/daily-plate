# Phase 17 · Photo review, correction history and reliability

S04, Q02 and Q03. Captured-photo analysis avoids continuous camera transmission. A scan can include one optional name. It goes to the existing testing gateway and OpenAI with the photo. No new model, extra request, permission or charge rate. The existing shared budget and scan quota apply. The name is untrusted context, excluded from accounting calls and logs. Keep it free of personal details.

Deploy the scan function with the current contracts, JWT verification and the existing live identity RPC. Keep x-plate-details at 2 to retain sodium on older gateways. The independent x-plate-points header requests optional percentage coordinates. Earlier clients receive the previous item keys. Positions are approximate. Missing coordinates must never be invented. On rollback, automatic scans still use the previous request format. Remove any optional name if an older server rejects it.

The camera and gallery both analyse a square crop. The current item, portion and contribution follow edits and removals. Pins and input hints are transient. Confirming can retain the resulting dish caption and thumbnail as usual.

At half the [WHO adult daily sodium limit](https://www.who.int/news-room/fact-sheets/detail/sodium-reduction) or above, review highlights the largest estimated source. A [Singapore chicken ham and cheese panwich](https://www.starbucks.com.sg/menu/food/hearty-sandwiches/chicken-ham-cheese-panwich) lists 934 mg. The reference is specific to that product. Check the label per serving or scale per 100 g once. Never cap a high estimate or substitute an unrelated product.

## Repeated servings

The active diary supplies up to 12 distinct recent photos from the latest 24 photo records. Only captions and food snapshots are used. The latest two or three matching plates must have an exact dish and one-to-one ingredient match, no batch or barcode, a high-to-low ratio at most 1.15 per ingredient and amounts between 65% and 150% of the current estimate. Use the median as an explicit option. Saved portions take precedence. No separate profile, migration or retention. Deleting a source meal removes it from future calculations. History includes unchanged confirmed estimates because previous records do not distinguish edits before confirmation.

Using [published weights](https://doi.org/10.31246/mjn-2018-0113) in table order, each of four dishes has two warm-up stalls and six further comparisons. Against the 2021 single-serving baseline, accepting every suggestion increased total absolute error by 198 g for char kway teow (two offers) and 22 g for roast chicken rice (one). No offers for carrot cake or laksa. Different vendors are a stress test. These whole-dish weights cannot establish photo accuracy or validate personal repeats. Collect consenting paired photos, net weights and repeat orders separately before automatic use.

Offline replay of six archived Nutrition5k responses gave mean absolute errors of 37.8 g, 64.4 kcal and 1.45 g protein. Three archived label cases gave mean sodium error of 2.7 mg and maximum 8 mg, with a carbohydrate miss of 60.4 g. These are development cases with previous model outputs. Recheck the actual label when available.

## Connection loss

The two-diary SQLite test injects an unavailable network, missing upload acknowledgment, a competing update during a delayed upload and a lost deletion response. Retrying must converge with the independent edit and photo intact, no duplicate write and no revived meal. The transport and cipher are test doubles. Retain a backup and retry on a stable network if a sync fails. A live two-phone trial over a throttled connection remains separate.

## Android handoff

0.17.0 build 19 uses the existing Android pilot signing identity and schema 6. No new native dependencies or permissions. Export an encrypted backup before updating. Install in place and avoid clearing storage. If an update fails, preserve the installation and verify the package identity and signing certificate. For a server rollback, leave the name blank for automatic scans. Level 2 nutrition remains available without points.

For offline acceptance, use the emulator camera and type Laksa. The displayed recipe comes from the selected name. Verify the second ingredient, change its portion, undo, then cancel. Check a fresh automatic scan separately after the gateway rollout. No private images or live credentials are needed for the repository tests.

## Build 20 · S04 photo review

The two rows of callouts leave the square crop visible. Cards show grams, calories and protein. Only items with coordinates receive a line and ring. Examples without positions include offline recipes and invisible sauces. The highlighted card shows the full name and available sodium. Tap again to restore all markers on the current page. Next cycles through the full set, including additional pages for narrow displays or larger text. The totals always cover the entire meal.

Test with six synthetic ingredients including one without a point. Check all five markers, isolate one, return to the group, remove a food and verify the total. Run the photo-review Maestro flow offline for the named recipe. No gateway, permission, model, cost, schema or dependency changes.

## Build 21 · S04, Q02

The photo review uses the same square crop as the scanner. Labels can move to avoid other labels, markers and crossing lines. Hidden, overlapping and uncertain predictions remain available as unplaced foods. Marker corrections belong to the active review. Stable row IDs keep them attached during changes to other ingredients. No additional model request, schema change or permission. See [thumbnail processing](../decisions/photo-marker-checks.md).

Three live public-photo scans used the existing testing quota. Android replay of the exact square inputs and responses exposed a misplaced white rice marker on a red plate and a tomato marker on potatoes. A first pass missed the rice because a catalogue name replaced the original name. The final replay used the prediction name, placed the rice point inside the rice, and withheld the unsupported tomato point. Tapping the tomato placed the marker without changing nutrition. The other two replays covered chicken rice and nasi lemak. Two uncertain items on the latter were left unplaced. The model also missed foods, including the egg in the nasi lemak photo. These development examples are too few to establish accuracy.

Run the camera UI and placement unit tests plus the Android photo-review flow. Test marker correction with a known photo after changes to the crop or preview. Check both the displayed target and the captured tap, especially after scrolling. If automatic positioning fails, hide the marker or place it manually and verify the ingredients before confirming.

## Build 22 · S04 and Q02

Every detected food gets one label. Selecting a food highlights it without hiding its neighbours. The label includes estimated protein for the current portion. A dash means missing nutrition. A question mark indicates uncertain identity. Missing locations get a label without a dot. Overlapping ingredients can share an endpoint. Layout compares several placement orders, avoids covering markers and extends the canvas if the phone cannot fit every label. No new permission, dependency, backend, schema or recurring cost.

Four approved scans were replayed through the Android review screen. The sandwich showed five ingredients, laksa four, char kway teow five and fried rice six. The six labels remained visible while selecting fried rice. The laksa was named curry noodle soup. Some overlapping ingredients in char kway teow and the fried rice garnish remain uncertain. These cases guided development and are not an independent accuracy benchmark. The sandwich rescan used a crop of the supplied screenshot, so its serving and nutrient predictions can differ. No measured weight was available.

The layout tests cover all 256 presence patterns for eight candidate locations across six width and font settings, including identical coordinates, edges and close clusters. Run `npm run check` and the Android photo-review and portions flows. When a point is absent, confirm that the label remains readable and that placing or hiding a marker leaves nutrition unchanged.

## Build 23 · S04 and Q02

Import the original square image where possible. A tall Daily Plate screenshot can be reframed if it contains a single clear meal square. The centre crop remains the fallback. If old labels or other content are visible in the source, use Retake and select the original photo. Review all ingredients even when the dots look right.

Four approved live test responses covered three repeats of the same sandwich photo and one nasi lemak. The bread coordinate varied from 52% to 61% down the crop. The three weight estimates totalled 250, 280 and 375 g. These photos have no measured ground truth. The nasi lemak response missed the egg. The visual checks can move a dot or leave it off, but cannot add missing foods or verify weight. Use the ingredient editor to correct the estimate before confirming.

On an explicit pair of sandwiches the portion control can show counts. Select one to halve the whole estimate including sodium, then switch back to two to check reversibility. This assumes equal sandwiches. For different fillings or sizes edit ingredients individually. Payment is separate. Ambiguous counts keep the ordinary serving control. Check that bread labelled “sandwich bread” does not produce a whole-dish duplication warning.

Replay the captured results locally without shipping private photos. The Android preview showed the five sandwich layers on all three repeats. The fried anchovy check moved the side dish marker away from rice. Automatic alignment is approximate, particularly in soup and mixed noodles. On six archived Nutrition5k inputs mean absolute draft errors remained 37.78 g, 64.35 kcal and 1.45 g protein. The three archived panels still include a 60.4 g carbohydrate transcription error flagged by the existing consistency warning. Review the printed panel where available.

### Android gallery regression

Test in airplane mode. Import an off-centre meal square with cream margins and text below the image. Check that all four photo edges survive and the text is excluded. A desktop resize alone missed the effect of Android JPEG colour bleed. Repeat with a real unannotated screenshot. If local recognition can name a dish but has no nutrition for it, the app explains why and offers manual entry. Do not infer a recipe from the predicted name alone.

For the sandwich fixture, perturb each input coordinate by up to three percentage points on either axis. A wide brown crust could previously attract the cheese dot. The regression includes a thin cheese strip and a broad brown surface, with ten different starting heights. This is a stability test on known cases, not an independent estimate of accuracy.
