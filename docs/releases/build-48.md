# Daily Plate 0.35.0 (Android Build 48)

2 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times, the light or dark choice and the name you give the app. The diary, backup and sync formats are the same as in Build 47, and there are no new permissions.

If you come from Build 46 or earlier, read the [Build 47 notes](build-47.md) first. Older builds can't open the updated diary, so update every phone that syncs.

## What changed for users

These come from a review of Build 46 by Codex.

- **Each meal has its own reminder.** A late lunch keeps its buttons when dinner's reminder comes. Before, the second one replaced the first.
- **Reminders stay until you act.** Tapping one while you are adding another meal, or closing the clock of **Pick a time**, no longer loses it.
- **Reminds again at 1:00 pm** now shows for a postponed meal, with the meal time under it. Changing that time moves the reminder and not the meal.
- **Food search order.** The food you name comes first, then plain foods, then dishes with it. "Potatoes" starts with boiled potato, and "boiled eggs" no longer lists eggplant.
- **Already paid.** When you log a meal again, you can say that it is already paid for, such as leftovers. Its price is then not added to your spending.
- **Delete body details** is now called that in every step, because your name stays.

## Fixed

- The 30-character limit for your name counts Korean letters, accents and joined Indian letters as people read them, however they were typed.

## Verification

Not checked on Android yet.

Known faults:

- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice of light or dark differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
