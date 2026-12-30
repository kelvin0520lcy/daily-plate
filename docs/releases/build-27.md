# Phase 19 · Daily Plate 0.21.0 · Android Build 27

**Decision** — Ready for continued private Android testing. The six regional photos are development examples. Portion and ingredient recognition still need independent qualification before a public release. This branch builds on [Build 26](build-26.md) and includes that branch’s changes. Review the [incremental diff](https://github.com/kelvin0520lcy/daily-plate/compare/feature/pilot-quotas-and-release-review...feature/phase-19-faster-logging-and-portions) if reviewing them separately.

## What informed the interface

- [Easy Diet Diary patient feedback](https://mhealth.jmir.org/2019/3/e12349) identifies copying meals and recent foods as useful shortcuts. A recent list can be difficult to discover. **Meals** puts search first and provides a visible repeat action for recent meals, including those with no photo.
- In a [Singapore mixed-methods study](https://www.jmir.org/2024/1/e46036/), participants valued photo entry and requested portion examples and goal summaries. **Progress → Protein** compares complete days with the targets that applied on those dates. The meal review retains the household portion guide.
- [Recognition rather than recall](https://www.nngroup.com/articles/ten-usability-heuristics/) informed the named ingredient choices and visible amounts. The screen keeps the existing cream, blue and orange palette. Testing found two nearly identical scrambled-egg choices. Search now merges case variants and names egg noodles explicitly.

These findings informed design decisions. They are not a usability study of Daily Plate. The next observation should time repeating an unsaved meal, choosing among similar ingredients and explaining a partial weekly average. Collect whether each task was completed and where the person hesitated. Keep observations outside the app and use the [private trial protocol](../pilot.md).

## What to try

1. Make an encrypted backup and keep the passphrase separately. Install the ARM64 testing APK over Build 26. Leave the old installation in place if Android rejects the signature. Verify **Settings** shows 0.21.0 · Build 27.
2. Log a paid meal without taking a photo or creating a favourite. Find it under **Meals** by ingredient, stall or caption. Tap to review a new copy. Cancel once, then repeat with a different portion. The first meal stays intact. A new payment uses the new diary date. Editing an existing receipt preserves its original payment date if the price is unchanged.
3. Enter a protein goal and open **Progress → Protein**. Days without a target and days with missing protein values are excluded from the goal comparison. A known zero counts. Weekly nutrient averages divide the known total by the number of days with any recorded value for that nutrient. Partial days can still understate intake. The coverage row shows how many ingredient values contributed.
4. With automatic analysis off, photograph a meal using the hint “egg”. Select **Boiled egg**, open the portion guide and choose **1 egg**. Check for 50 g. Cancel without saving. Label transcription requires energy, protein or both. An entered zero is valid.
5. Check the dish, amount and marker positions on every scan. A supported noodle soup can show an adjustment if its ingredient weights substantially exceed the stated volume. **Use original photo estimate** restores the original quantities. Choose how much of the separate broth you drank. Only confirmation writes a meal.

## Accuracy and remaining uncertainty

Replayed saved responses without new uploads, model calls or provider charges. The [Indonesian atlas cases](build-26.md) have matched published total weights. They do not provide per-ingredient nutrition, location or weight truth. The same six responses were used to identify the issue and check the change.

| Development set | Measured result | Limitation |
| --- | --- | --- |
| 6 regional photos | Mean absolute error 118.7 → 99.7 g. Mean signed error +68 → +49 g | Only soto mie changed, from 610 to 496 g for a 250 g bowl. The other five estimates were unchanged. Porridge is still misidentified. |
| 6 archived [Nutrition5k meals](../phases/phase-11.md) | Draft mean absolute error 37.8 g, 64.4 kcal and 1.45 g protein | No improvement from Build 26. No paired sodium values. |
| 3 [printed labels](../phases/phase-7.md) | Printed gram basis and protein matched all three. Sodium mean absolute error 2.7 mg. Both eligible calorie references matched. | One carbohydrate reading missed by 60.4 g. One inconsistent energy reference was excluded. Always cross-check the serving column. |
| 32 Singapore stall servings | Existing leave-one-stall-out checks run under `npm run eval:portions` | Variation in stall size is substantial. These do not have paired photos. |

The soup check uses 248 g per cup as a rough comparator from [USDA SR28, item 06419](https://ods.od.nih.gov/pubs/usdandb/zinc-food.pdf#page=198). This prepared chicken noodle soup is a proxy, not a measured density for local recipes. No nutrient values are imported from this reference. Require a single whole bowl, an explicit volume, noodles and one identifiable broth. Reject ambiguous sides, multiple bowls, ingredient-only quantities and wide ranges. Use the high end of an accepted range only when the ingredients exceed it by over 10% and the adjustment reduces the weight by at most 25%. Preserve ingredient proportions. These are provisional guardrails. No estimate is calibrated from the atlas answer at runtime.

## Verification by area

| Area | Evidence | Still to verify |
| --- | --- | --- |
| Home, entry, edit, backdating and deletion | SQLite and UI tests, Android fresh diary, cold restart, upgrade, copy and delete | Physical phone and long-term usage |
| Meals, recipes, prices and goals | Android favourite, recent search, cancellation, price edit, recipe yield, spending and weekly goals. Unit tests cover changing goals, coverage, price dates and currency separation | Observe speed and discoverability with a participant |
| Camera and meal review | Android camera, denial, retake, name hint, offline dish correction, marker placement, saved labels, serving fractions, oil, soy, local recipes, manual barcode and portion guide. UI tests exercise simulated scans, response failures and cancellation. Source matching checked across all 100 bundled ingredients | Real camera quality, live GPT and physical barcode scans |
| Backup, restore and exports | Emulator passphrase mismatch, disabled erase action and cancellation. Native cipher and archive tests, portable restore, export and corruption fixtures | Physical file picker, cross-device file transfer and destructive restore on a dedicated test handset |
| Account, isolation and quota | Emulator sign-in and sign-up forms and consent. Synthetic account switching, mocked session and quota responses, disposable PostgreSQL access and contention tests | Fresh hosted sign-in, email delivery and account deletion |
| Encrypted sync | Offline two-diary convergence, conflicts, stale writes, wrong keys, deletions, dropped responses and interrupted network replay | Two live authenticated devices on a poor connection |

The automated check includes formatting, lint, module boundaries, type checks, offline evaluations and 222 tests. The frozen Deno run passed 17 checks with overlap. The Android suite exercised all 14 Maestro flows across two disposable emulators in airplane mode. Initial launches timed out waiting for empty state and the payment editor. Both targets were visible in the captured frames. The retries passed without changing diary behaviour or removing assertions. The final package repeats focused checks after the choice and validation fixes.

The build uses the same test certificate as Build 26, package `com.kelvinlee10.dailyplate.dev`, ARM64 and Android backup disabled. SHA-256 `f48b9efa0831f338b3b033960a44ca5141f27eb9d188933a5f1e87146541b709`. Keep private fixtures, exports and APKs out of Git. No new permissions, telemetry, dependencies, database migrations, deployments or changes to the shared scan budget this phase. Authentication and sync request the same redirect rejection behaviour as the scan client. Native networking behaviour needs verification before relying on that option as a security boundary.

## Maintenance and rollout

The recent list uses the active diary only. It reads at most 24 recent non-photo meals before joining their ingredient records, then shows up to 12 distinct entries alongside the existing recent photos. No persistent history index is added. The camera keeps separate modules for exact ingredient resolution, bowl evidence and proportional allocation. The weekly aggregate stays in the shared core. Goal interpretation stays in the insights feature.

For a regression, stop distribution, use manual review and ship a compatible forward fix. Never uninstall a populated diary to troubleshoot an upgrade. Leave automatic estimates in private testing pending the held-out benchmark, a manual comparison, a consented 14-day trial, hosted security and deletion checks and production signing review.
