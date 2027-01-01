# Daily Plate 0.26.2 (Android Build 39)

31 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. Build 38 can't open the diary afterwards. It also refuses a backup or a synced copy in which goals were cleared.

If you sync more than one phone, update all of them before you sync again.

This build is signed with a [private key](../decisions/signing-key.md) instead of the public sample key. On Android 9 and later it installs over Build 38 like any other update. Android 7 and 8 still accept updates signed with the sample key.

## What changed for users

- **Suggested goals.** There is no suggestion for an age over 78, a height outside 140 to 210 cm, a BMI outside 16 to 50, or a result under 1,200 kcal. You can still enter your own goals.
- **Food sources.** Search, the food form and meal details say where the numbers come from. Editing any nutrient removes that line.
- **Local dishes.** Thirteen entries were [corrected against measured meals](../decisions/food-database.md#corrections-in-0262), mostly with more sodium. Char kway teow has less fat. Fried rice and biryani have more calories. Meals already saved keep their numbers. A favourite saved with an old value opens as your own food.
- **Missing values.** A total that lacks some foods starts with **At least**.
- **Unfinished meals** show under the week on Today, with a name and an undo after **Discard**.
- **Barcodes.** A food you have logged before shows your portion first, then the label. Drinks looked up online show mL. The diary doesn't store the unit, so the same drink shows g the next time.
- **Unsure photos** start with a dish search.
- **Older meals** without a name can be named from their details.
- **Progress** keeps past days apart from today so far.
- **Goals.** Cleared goals stay cleared when you keep a spending limit.
- **Goal dates.** Picking another start date shows the goals already set for it. If you have typed something first, the screen says that saving replaces them.
- **If the diary doesn't open**, the screen says why and what to try.

The scan and sync services are unchanged.

## Verification

The signed APK has the SHA-256 `f5b6f387267d08b07bea6fc4eb8ae6acafa506a9c1d068dd3e8e69b4951627b0`. It was built from commit `89e10fe`, and its certificate has the SHA-256 `fe979dd0fbbbef7c4a2addc2695b091e3f4ca2bb29bde6b9e128a40ea4bc5e41`.

The same contents were checked on an Android 15 emulator with made-up data, signed with a throwaway key:

- It installed over Build 38 and kept the diary, settings and an unfinished meal. A file with only the sample signature was refused.
- Backup, uninstall, install and restore brought back everything compared except the unfinished meal. Build 38 backups and one over 16 MB restored.
- Goals on other dates, **Undo** after a discard, food sources, **At least** totals, goal limits and a drink in mL worked. The screens were checked at 360 × 640 dp with text at 100% and 140%.
- An earlier file of this build also opened and logged a meal on Android 17 with 16 KB pages.

Not tested: a real phone, live scans, sign-in, cloud sync and Android 7 to 14 and 16. The Maestro flows were not run.

Known faults:

- On a small screen with text at 140%, the **Meal saved** message covers **Set it myself** for a few seconds.
- At that text size, **At least** and **kcal** touch the ring in the details of a meal with a missing calorie value.
- At 360 × 640 dp, the buttons for naming a meal with a photo break in the middle of words.
