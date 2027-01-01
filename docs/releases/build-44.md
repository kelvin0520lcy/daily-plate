# Daily Plate 0.31.0 (Android Build 44)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times and the name you give the app. Backups and sync keep the format of Build 43, but Build 43 can't open the updated diary.

## What changed for users

The reminder changes come from Kelvin's test of Build 43 on a phone.

- **On time.** Reminders no longer wait for Android to group them.
- **Hard to miss.** They vibrate twice and appear over other apps. A silent phone or Do Not Disturb still keeps them quiet. If you had changed the sound of the old reminders in Android's settings, set it again. If you had turned them off there, they stay off.
- **Today, Tomorrow and Usual.** They are side by side in **Meal reminders**. A changed or postponed meal shows its new time, with the usual time beside it.
- **In 30 min** and **In 1 hour.** The app shows the new time at once, and a short message says when it will ask again.
- **Before the meal.** Choose on time, or 10, 15 or 30 minutes before, under **Usual**.
- **Pick a time.** The clock says which meal it is for.
- **Your name.** **Profile** asks [what to call you](../decisions/preferred-name.md). It is optional. Today greets you once a day, and the name stays on this phone and out of notifications.

## New permissions

`USE_EXACT_ALARM`, or `SCHEDULE_EXACT_ALARM` on Android 12, lets reminders come on time. Android grants them without asking. Google Play accepts the first only from alarm and calendar apps, so a Play release would need [another way](../decisions/meal-reminders.md).

## Verification

Not checked on Android yet.

Known faults:

- Searching "eggs" finds only scrambled egg, while "egg" also finds boiled and fried egg.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- A hairline gap can show just above the torn edge of the receipt on Today.
