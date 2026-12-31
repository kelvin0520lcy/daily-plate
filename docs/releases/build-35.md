# Daily Plate 0.25.0 (Android Build 35)

30 December 2026, private pilot. The diary format is unchanged, so Build 34 diaries open directly. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. If you sync more than one phone, update all of them before you sync again. Build 34 and earlier reject a backup or synced meal that uses one of the new foods.

## What changed for users

- **New look.** The app has a new logo, colours and lettering, and a dark mode that follows the phone. Today, Meals and Progress sit in one bar with an **Add** button beside them. Settings opens from the button on Today.
- **Today** shows the day's calories in a ring next to the exact number.
- **Names on the photo.** After a scan, each food is named where it sits on the plate. Tap one to change its weight with a ruler, rename it, move its dot or remove it. You can hide the names.
- **Failed scans** keep the photo. You choose whether to try again, estimate offline or type the meal in. Trying again may use another scan.
- **Nutrients by weight.** Typed foods show their nutrients as you change the grams. Foods such as chicken breast can be weighed raw or cooked, and protein powders can be entered in scoops.
- **Estimated prices** go by the meal and no longer by the drink or snack beside it.
- **Typed numbers** keep their first digit. In Build 34 a first calorie goal of 1850 could be saved as 850, so check your goals once after updating.
- **More foods.** The offline list has 246 foods, five typical protein powders and eleven local drinks and breads. The [sources](../decisions/food-database.md) are listed.

## Scan service

The service now allows a slow scan 25 seconds instead of stopping it at 16.5, and the app waits up to 32 seconds for the answer. Before this, a scan that had already been paid for could be lost. One signed-in scan has been checked with these limits, on an Android emulator. A nasi lemak photo took just under 20 seconds and all eight dots were on the right food.

## Verification

The APK has the SHA-256 `cbaa0340f5b97a97b464db4a7c52954b9fca6636f52327264de8307ac31dbdc6` and was built from commit `e05b0a8`. On an Android emulator this file installed over Build 34 and kept the meals, photo, favourite, goals and profile, also after a restart. Typed goals and weights, moving a dot and logging a favourite were checked on it.

Dark mode, a small screen with large text, the weight ruler, food search and protein scoops were checked on the build just before it, which differs only in how number fields take focus.

Not tested on this file: sign-in and live scans, a real phone, the camera, barcodes, and backup and restore. The scan described above used a test build with the same scan limits. The Maestro flows were edited for the new screens but not run.

Known faults:

- Swiping up from the large grams number doesn't scroll the page.
- Tapping a number field that already has the cursor doesn't select the number.
- The day before a goal starts says **Set a daily goal**.
- **Hide names** can cover a dot at the bottom left of the photo.
- The packaged food page has a green strip in dark mode.
