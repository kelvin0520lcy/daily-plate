# Daily Plate 0.28.0 (Android Build 41)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal and your reminder times. The diary format, backups and sync are the same as in Build 40.

## What changed for users

This build adds [meal reminders](../decisions/meal-reminders.md). They are off until you turn one on under **Settings → Meal reminders**, and only then does Android ask for permission to show notifications.

- **Usual times.** Breakfast, lunch and dinner each have their own time and switch.
- **Different days.** Today and tomorrow can have their own times. Today shows the next reminder, which opens the plan.
- **A question about the day.** The phone can ask the evening before, or in the morning, when you will eat. **Same as usual** and **None tomorrow** answer it without opening the app.
- **When one comes.** Tap it to open **Add a meal**, or choose **In 30 min**, **In 1 hour** or **Pick a time**. It stays away if you logged a meal in the two hours before.

Reminders can come a few minutes late, because Android groups them to save battery. The times stay on this phone. The notification names the meal, such as lunch, and nothing from your diary.

## Verification

Not checked on Android as a release build yet. An earlier version of the reminders passed a check on Android 15 and 17 emulators.

Known faults:

- On a 360 × 640 dp screen, the keyboard covers **Save price** and **Cancel** until you close it.
