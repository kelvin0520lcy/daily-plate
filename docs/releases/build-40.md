# Daily Plate 0.27.0 (Android Build 40)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal. The diary format, backups and sync are the same as in Build 39.

## What changed for users

This build changes how existing screens look. The [design notes](../decisions/design-system.md) give the reasons.

- **Today.** A plate fills towards the calorie goal, with a receipt for the day beside it. The small plates open the other days of the week. In the morning, an empty day offers breakfasts you have eaten on at least two earlier days.
- **Add a meal** opens a sheet with photo, barcode, search and your favourite.
- **Photo estimates** put the total right under the photo, and the names show grams. A yellow note asks about each food that was hard to see. You can save without answering.
- **Log again** shows the portion and last price before anything is saved.
- **Progress** colours each bar by the time of day the meals were logged.
- **Stickers** stand in for meals without a photo.

Two things are gone from Today. You can no longer tap part of the ring to see one meal, and the week plates replace the previous and next day arrows. In a saved meal, tapping a food now opens it for editing.

## Verification

The signed APK has the SHA-256 `6df45aa107abfde0b10e6d1079b4a4afae28ce0e0c504b6d00d50a2e4a83b4c5` and was built from commit `f640f39`. It has the same signer as Build 39. On an Android 15 emulator with made-up data:

- This file installed straight over Build 38 and kept meals, a photo, goals, the spending limit, a barcode food, settings and an unfinished meal. A Build 38 backup restored.
- The same contents, signed with a throwaway key, updated Build 39 and restored its backup. Handwriting, stickers, dark mode, dragging a dot and **Log again** worked. On Android 17 with 16 KB pages, they opened and logged a meal.
- The new screens were checked at 360 × 640 dp with larger text before the version was set.

Kelvin then installed this file on a phone, was asked to try sign-in, a meal photo, a live scan and a barcode, and reported that everything works. The report didn't list the results one by one.

Not tested: cloud sync and Android 7 to 14 and 16. The Maestro flows were not run.

Known faults:

- On a 360 × 640 dp screen, the keyboard covers **Save price** and **Cancel** until you close it.
