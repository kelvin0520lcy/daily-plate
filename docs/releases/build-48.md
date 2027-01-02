# Daily Plate 0.35.0 (Android Build 48)

2 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times, the light or dark choice and the name you give the app.

The diary changes for meals logged from memory, so Build 46 can't open it or restore a backup that has such a meal. If you sync, update every phone. There are no new permissions.

Build 47 was never released. Its changes are part of this build.

## What changed for users

From Kelvin's own use of the app:

- **Japanese food.** Search finds 83 more dishes, such as chicken katsu curry, gyudon, oyakodon, sushi, ramen, udon and takoyaki. Rice is a separate food in the rice dishes, so you can change how much you ate. The values come from USDA records and [our own recipes](../decisions/food-database.md).
- **Forgot the photo?** In **Add a meal**, pick one of your usual dishes or search for one. Say if it was small, normal or large, and how much of the rice you ate. For sushi, dumplings, satay and other foods in pieces, say how many. It is saved as an estimate [from memory](../decisions/log-from-memory.md) with a likely range of calories.
- **Shorter wait.** A reminder now has **In 10 min**, **In 30 min** and **Pick a time**. Android shows three buttons at most, so **In 1 hour** is gone. **Pick a time** starts an hour ahead instead.
- **Eating now?** A reminder you postponed comes back with **Take a photo**, **Already ate** and **In 10 min**. With large text the reminder buttons use shorter words, such as **Photo** and **Eaten**.

From a review of Build 46 by Codex:

- **Each meal has its own reminder.** A late lunch keeps its buttons when dinner's reminder comes. Before, the second one replaced the first.
- **Reminders stay until you act.** Tapping one while you are adding another meal, or closing the clock of **Pick a time**, no longer loses it.
- **Reminds again at 1:00 pm** now shows for a postponed meal, with the meal time under it. Changing that time moves the reminder and not the meal.
- **Food search order.** The food you name comes first, then plain foods, then dishes with it. "Potatoes" starts with boiled potato, and "boiled eggs" no longer lists eggplant.
- **Already paid.** When you log a meal again, you can say that it is already paid for, such as leftovers. Its price is then not added to your spending.
- **Delete body details** is now called that in every step, because your name stays.

## Fixed

- **Save name** stays above the keyboard on small screens, and the keyboard's tick saves the name.
- Udon soup had too little sodium. Meals you already saved keep their numbers.
- The 30-character limit for your name counts Korean letters, accents and joined Indian letters as people read them, however they were typed.
- A backup that can't be opened now says that it may come from a newer version of the app.

## Verification

Not checked on Android yet.

Known faults:

- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice of light or dark differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
