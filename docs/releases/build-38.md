# Daily Plate 0.26.1 (Android Build 38)

31 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. Meals can now carry a name that older versions don't know, so Build 37 can't open the diary afterwards. It also refuses a backup or a synced copy with such a meal.

If you sync more than one phone, update all of them before you sync again.

## What changed for users

- **Barcodes.** A packaged food you have logged once comes back with its label and last portion, including foods logged in earlier builds. You no longer have to save it as a favourite.
- **New barcodes** are looked up on [Open Food Facts](https://openfoodfacts.org). Anyone can edit its values, so check them against the pack. If it has no label, add it once by photo or by typing. The app sends the barcode number and nothing about you or your diary, but the service also sees your IP address.
- **Dish names.** A dish picked in food search, such as laksa, keeps its name and shows **recipe estimate**. You can change the name, and Meals finds the dish by its name or an ingredient. Meals logged before this version keep their old titles until you edit them.
- **Edit price** on a saved meal changes the price, currency and place without opening the foods.
- **Photo estimates** show the weight and price above **Confirm meal**. Tap either one to change it.
- **Today** says when you are already past a limit, even if some foods have missing values. The ring says whether it shows the day or one meal.
- **Progress** says how many days each average uses and leaves out today until it ends.
- **Small screens.** The tabs hide while you type, the goal buttons stay clear of them, and dish suggestions stay above the keyboard.
- **Goals.** If you have no spending limit, clearing today's goal no longer shows a goal that starts tomorrow.

The scan and sync services are unchanged.

## Verification

The APK has the SHA-256 `7e696c430eed252b4f4c6af626a89454828724ae3bb4012eae19c1f7c1e3e60d` and was built from commit `907c3a5`. On an Android emulator with made-up data, this file installed over Build 37 and kept everything. These were checked on it:

- A named meal after a restart and after an encrypted backup and restore, and the restore of a Build 37 backup.
- Typed barcodes: one found on Open Food Facts and found again offline after logging, one that isn't there, and one logged in Build 37. Airplane mode and declined camera access keep both ways to add a label.
- The weight and price buttons, goal buttons, search and passed limits, on a 360 × 640 dp screen with text at 100% and 140%.

The emulator check didn't cover a real phone, barcodes or labels through the camera, live scans, sign-in and cloud sync. The camera was later tried on a phone and reported working, without saying whether that included a barcode. The Maestro flows were not run.

Known faults:

- With a daily spending limit set, clearing today's goal still shows a goal that starts tomorrow. Yesterday can show it too.
- On a small screen with text at 140%, the **Meal saved** message covers **Set it myself** for a few seconds.
- The meal list on Today doesn't show **recipe estimate**. The review, the meal's details and Meals do.
