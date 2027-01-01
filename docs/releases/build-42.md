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

Not checked on Android yet.

Known faults:

- If you postpone the lunch reminder and dinner's comes before it, the postponed one never comes.
- **Pick a time** on a reminder opens the whole day's plan instead of the clock.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- On a 360 × 640 dp screen, the keyboard covers **Save price** and **Cancel** until you close it.
