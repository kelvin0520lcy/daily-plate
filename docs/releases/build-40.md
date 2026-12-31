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

Not checked on Android as a release build yet. The new screens passed an Android 15 emulator check before the version was set.

Known faults:

- On a 360 × 640 dp screen, the keyboard covers **Save price** and **Cancel** until you close it.
