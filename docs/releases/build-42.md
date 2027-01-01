# Daily Plate 0.29.0 (Android Build 42)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal and your reminder times.

If you sync more than one phone, update all of them. Once a meal has a category, a phone still on Build 41 stops syncing and says "Can't unlock the cloud copy. Check the sync passphrase and account." Your passphrase is fine. The phone keeps its own new meals and syncs again after the update. Build 41 also can't open the updated diary, or a backup that holds a category.

## What changed for users

- **Meals of the day.** Each meal is now [breakfast, lunch, dinner, supper, a snack or other](../decisions/meal-kinds.md). Today always lists the first three, with **Not recorded** when one is empty. Tap it to add that meal.
- **One tap to change it.** The app suggests the meal from the time, such as lunch from 11 am to 3 pm. You can change it before you save, or later in the meal.
- **Older meals.** They are listed by the time you logged them, or under **Other** if you entered them on another day. Nothing is saved on them until you choose.
- **Progress.** The bars show breakfast, lunch and the rest instead of morning, midday and evening.
- **Reminders that fit the meal.** A lunch reminder now stays away only once today's lunch is recorded. In Build 41, any meal kept every reminder quiet for two hours. A time you set after recording the meal still comes, and the day's plan says when a reminder won't. Tap the reminder to add that meal.

Today also says **Notifications are off** when Android won't show your reminders.

## Verification

This build was not given to testers, because Build 43 followed on the same day. It was made from commit `7b101d4` and checked on an Android 15 emulator with made-up data, signed with a throwaway key.

- Updating from Build 41 kept meals, a photo, an unfinished meal, goals, settings and reminder times. Older meals were listed by their logged time or under **Other**. Backups from Builds 41 and 42 restored, and Build 41 was refused over it.
- Adding to an empty lunch, changing the meal after a photo and moving a saved meal worked. The category survived changes to the price, name and weight, and Undo. Progress matched.
- A snack before lunch didn't stop the lunch reminder, and a recorded lunch did. Recording lunch removed the reminder on screen. A time set after lunch still came, and yesterday's lunch didn't count for today.
- A Build 41 reminder left on screen disappeared during the update. The next ones stayed set.
- Today, the meal picker and the add screen fit at 360 × 640 dp with text at 140%, in light and dark.
- On Android 17 with 16 KB pages, it opened, logged a meal and showed a reminder.

Reminders came 17 to 98 seconds late on the emulators.

Not tested: a real phone, cloud sync, sign-in, live scans, a full night, and the evening and morning questions. The Maestro flows were not run.

Known faults:

- If you postpone the lunch reminder and dinner's comes before it, the postponed one never comes.
- **Pick a time** on a reminder opens the whole day's plan instead of the clock.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- On a 360 × 640 dp screen, the keyboard covers **Save price** and **Cancel** until you close it.
