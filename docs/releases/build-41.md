# Daily Plate 0.28.0 (Android Build 41)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal and your reminder times. The diary format, backups and sync are the same as in Build 40.

## What changed for users

This build adds [meal reminders](../decisions/meal-reminders.md). They are off until you turn one on under **Settings → Meal reminders**, and only then does Android ask for permission to show notifications.

- **Usual times.** Breakfast, lunch and dinner each have their own time and switch.
- **Different days.** Today and tomorrow can have their own times. Today shows the next reminder, which opens the plan.
- **A question about the day.** The phone can ask the evening before, or in the morning, when you will eat. **Same as usual** and **None tomorrow** answer it without opening the app.
- **When one comes.** Tap it to open **Add a meal**, or choose **In 30 min**, **In 1 hour** or **Pick a time**. With an unfinished meal, the tap opens Today, where you can resume or discard it. A reminder stays away if you logged a meal in the two hours before.

Reminders are not exact, because Android groups them to save battery. On the emulator they came within about 3 minutes, but Android [allows up to an hour](https://developer.android.com/develop/background-work/services/alarms), and longer with battery saver on. The times stay on this phone. The notification names the meal, such as lunch, and nothing from your diary.

## Verification

The signed APK has the SHA-256 `8b79718018951e70eb9a195617424f0c62228d9bdb5020098fedc0f9a31a4799` and was built from commit `6ceaeda`. It has the same signer as Build 40. On an Android 15 emulator with made-up data, it installed over the signed Build 40 and kept meals, a photo, goals, the spending limit, a barcode food, settings and an unfinished meal. A lunch reminder came about a minute late and opened **Add a meal**.

The same contents, signed with a throwaway key, were checked more fully:

- Updating from Build 40 kept the diary, an unfinished meal, goals and settings, and a Build 40 backup restored. Reminders were off and Android asked for nothing.
- **Allow** and **Don't allow** both worked. A tap opened **Add a meal** with the app open, in the background and closed.
- A reminder stayed away after a meal logged 90 minutes before it, and after midnight when it was due at 11:48 PM. Both were tried with the phone switched off at the due time.
- Reminders still came after a restart and after installing the same build again.
- The reminder screens fit at 360 × 640 dp with text at 140%, in light and dark. The time picker and the notifications-off warning were seen in dark only.
- On Android 17 with 16 KB pages, it opened, logged a meal and showed a reminder.

Not tested: a real phone, a full night, daylight saving and cloud sync. In this file, the question's answers, the morning question and the three later buttons were not tried either. The Maestro flows were not run.

Known faults:

- A reminder you set after logging a meal is also skipped for two hours, and the app doesn't say so. Kelvin met this on a phone.
- If you refuse notifications, Today still shows the next reminder although none can appear. The reminder pages do warn about it.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once.
- On a 360 × 640 dp screen, the keyboard covers **Save price** and **Cancel** until you close it.
