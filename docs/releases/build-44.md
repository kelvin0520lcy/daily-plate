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

This build was made from commit `cdea9f1` and checked on an Android 15 emulator with made-up data, signed with a throwaway key.

- Updating from Build 43 kept everything, and a postponed lunch still came. A Build 43 backup restored and left the name in place. Build 43 was refused over it.
- Reminders came within about a second, also with the screen off and the phone forced idle. They vibrated and appeared over another app. Vibration while idle was not confirmed.
- **In 30 min** changed the open app at once and left the usual times alone. A reminder 10 minutes before came once.
- The three tabs and the clock fit at 360 × 640 dp with text at 140%, in light and dark. A restart and a time zone change kept the right times.
- The greeting showed once a day, and the name survived a restart.
- On Android 17 with 16 KB pages, it opened, logged a meal and showed a reminder.

The signed file (SHA-256 `efa693604b2152742f65c4ef7b03fc6628b471e53ea3922f10d1a11da1c57802`) then passed a short check as an update over the signed Build 43. Kelvin tried it on a phone: reminders arrived, postponing changed the time shown, earlier reminders worked and the name could be changed.

Not tested: Android 12, a full night, sign-in, cloud sync and live scans. The Maestro flows were not run.

Known faults:

- On Kelvin's phone, a reminder set for 10 minutes before a meal came about 20 seconds late.
- If you change how early to remind you while a reminder is showing, that meal's reminder can come a second time.
- If you had turned reminders off in Android's settings, they come back silent when you turn them on again. Set **Meal reminders** to pop up and vibrate there.
- After changing time zones and back in one day, a reminder can come once in each.
- Searching "eggs" finds only scrambled egg, while "egg" also finds boiled and fried egg.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- A hairline gap can show just above the torn edge of the receipt on Today.
