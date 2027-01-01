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

Not checked on Android yet.

Known faults:

- In Build 44 a reminder set for 10 minutes before a meal once came about 20 seconds late on Kelvin's phone. Later tries were almost on time, and we don't know the cause.
- Searching "eggs" finds only scrambled egg, while "egg" also finds boiled and fried egg.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- A hairline gap can show just above the torn edge of the receipt on Today.
