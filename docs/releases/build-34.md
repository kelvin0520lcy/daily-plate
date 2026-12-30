# Daily Plate 0.24.0 (Android Build 34)

30 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

This version adds a profile to the diary database, so an older version can't open the diary afterwards. Make an encrypted backup first.

If you sync more than one phone, update all of them before you save a profile. Build 33 and earlier can't read a backup or cloud copy that contains one, and report it as a passphrase problem.

## What changed for users

- **Numbered ingredients.** After a GPT photo estimate, small dots on the photo match the rows of the ingredient table. Tap a dot or a row to highlight both, and drag a dot that is in the wrong place. Offline estimates have no dots.
- **Correcting an estimate.** Every food can be renamed, matched to other nutrients, reweighed or removed, and you can add one that was missed. Start from **Worth checking** or the food's row. You can also mark a food on the photo yourself.
- **Profile.** Enter your age, height, weight, activity and fitness goal under Settings to see estimated daily needs. You can copy them into your goals, check them and then save. If you only fill the empty goals, they add up to the calorie goal you already set. The [formulas and sources](../decisions/profile-estimates.md) are published, and some people get no estimate for safety.
- **Today** without a calorie goal shows an empty ring with **Set a goal** and **Estimate it for me**. It also shows your 7-day sodium average, and the note about a salty meal is calmer.
- **Meals** logged from the Meals tab always go to today, even after you looked at another day. A meal without a protein value says so instead of showing a dash.
- **Backup and sync** include the profile, encrypted. JSON and CSV exports leave it out.

## Scan service

Ingredient positions were deployed to the testing service on 30 December 2026. In the [position test](../decisions/ingredient-dots.md) 266 of 276 dots landed on the right food. No signed-in scan from the app has used them yet.

## Verification

The APK has the SHA-256 `486992a6335cb2e51e3798f9daeaa46b41496d7228c009eca8430d0cf7726bc2` and was built from commit `b8d5533`. On an Android 15 emulator this file installed over Build 33 and kept the meals, photo, goals, spending and favourite, also after a restart. A profile was saved, backed up with encryption, deleted and restored.

Not tested: a signed-in GPT scan with this file, a real phone and TalkBack.

Known faults on very small screens with large text: the **Yesterday** title breaks onto a second line, two tab names nearly touch and a unit can wrap on **Profile**.
