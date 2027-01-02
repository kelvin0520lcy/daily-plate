# Daily Plate 0.32.0 (Android Build 45)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times and the name you give the app. The choice of light or dark is left out too. The diary, backup and sync formats are the same as in Build 44, and there are no new permissions.

## What changed for users

These come from Kelvin's test of Build 44 on a phone.

- **Light or dark.** Settings has an **Appearance** choice of Light, Dark or System, which follows the phone. It starts on System, as before, and [applies to the whole app](../decisions/appearance.md).
- **Profile.** It now opens as a page to read, with your name, details and estimated needs. **Edit profile** is on that page. The whole card at the top of Settings opens it.
- **Settings button.** A yellow circle with a person replaces the first letter of your email.
- **Greeting.** A new name is greeted the next time you open Today. Before, it could wait until the next day.
- **Reminder settings.** How early to remind you and whether to ask about the next day have a page of their own. It opens from **Today**, **Tomorrow** and **Usual**.

## Fixed

- **In 30 min** and **In 1 hour** now come at the minute the app shows. They counted from the second you tapped, so they could be almost a minute late.
- Changing how early to remind you no longer brings back a reminder that already came.
- Reminders that were turned off in Android's settings before Build 44 come back with vibration when turned on again. If you turned them on in Build 44, set **Meal reminders** to pop up and vibrate there.
- On phones with three navigation buttons, the strip behind them now matches when the app changes between light and dark.

## Verification

This build was made from commit `9bc7a57` and checked on Android 15 and 17 emulators with made-up data, signed with a throwaway key.

- Updating from Build 44 kept everything. With no choice made, the app still follows the phone.
- Light, Dark and System stayed after a full close, a restart and with "Don't keep activities" on. No flash of the other mode showed in 12 starts.
- **In 30 min** and **In 1 hour**, tapped some seconds into a minute, came at the minute shown.
- On Android 17 with 16 KB pages, it opened and worked.

An earlier file of this build, from commit `1422794`, passed these, and they were not repeated:

- A Build 44 backup restored, and Build 44 was refused over this build.
- Profile, the Settings button, the evening greeting and Reminder settings worked, also at 140% text on a small screen.
- A reminder that came was not repeated, and one turned off in Build 43 came back with vibration. With the app closed and the screen off, reminders came within 0.2 seconds.

The signed file (SHA-256 `1bfec285f7504bf16a95c1c1aa1da329c44159fcab6db46018803e4fece1f2c0`) then passed a short check as an update over the signed Build 44. Kelvin tried it on a phone and was mostly happy with it. A separate review of the signed file by Codex, on an emulator, found no crash or lost data. Its suggestions are for the next build.

Not tested: Android versions other than 15 and 17, the date picker in both modes, sign-in, cloud sync and live scans. The Maestro flows were not run.

Known faults:

- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- A reminder postponed in Build 44 keeps its seconds until it has come.
- In Build 44 a reminder set for 10 minutes before a meal once came about 20 seconds late on Kelvin's phone. Later tries were almost on time, and we don't know the cause.
- Searching "eggs" finds only scrambled egg, while "egg" also finds boiled and fried egg.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- A hairline gap can show just above the torn edge of the receipt on Today.
