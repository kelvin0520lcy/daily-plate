# Daily Plate 0.33.0 (Android Build 46)

2 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times, the light or dark choice and the name you give the app. The diary, backup and sync formats are the same as in Build 45, and there are no new permissions.

## What changed for users

These come from a review of Build 45 by Codex.

- **Pick a time** on a reminder now reminds you at exactly the time you pick, and the meal time stays as it was. Before, 8:42 with 10 minutes before came at 8:32.
- **Reminded at 12:20** shows beside a meal once its reminder has come.
- **Settings** shows only your name and **View profile**. Your year of birth, height and weight are on the profile page.
- **Your name** has its own short page, with **Save name** and **Remove name**. It can have up to 30 characters, and a longer one is explained instead of being cut. Deleting your body details keeps your name.
- **Food search.** "Eggs", "potatoes" and other common plurals find the same foods as one of them.
- **Log again** says **Will add RM 2.50** instead of **Last price**, because saving counts the price again.

## Fixed

- A snack changed to lunch now stops a lunch reminder set earlier that day.
- A name that couldn't be saved no longer leaves the other profile details half saved.
- The greeting's new day starts at 5 am on days when the clocks change too.
- The hairline gap above the torn edge of the receipt on Today should be gone.

## Verification

Not checked on Android yet.

Known faults:

- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice of light or dark differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
