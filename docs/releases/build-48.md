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

This build was made from commit `52fbb33` and checked on Android 15 and 17 emulators with made-up data, signed with a throwaway key.

- Updating from Build 46 kept everything, including a postponed reminder. Backups from Build 46 and this build restored, and Build 46 was refused over this build.
- Foods in pieces asked how many. Choosing **Large** on four days, or no rice once, left the normal portion as it was.
- Two reminders in the same minute, or a few minutes apart, each kept their own buttons. Postponing one left the other alone. They went at midnight.
- No reminder button was cut with text up to 200% on a 360 × 640 dp screen.
- Food search, **Already paid**, deleting body details and names with accents or Korean letters worked. Search was as quick as in Build 46.
- On Android 17 with 16 KB pages, it opened and worked.

Not tested: a real phone, other Android versions, TalkBack, sign-in, cloud sync and live scans. The Maestro flows were not run.

Known faults:

- The estimated price of foods in pieces doesn't follow the number, so 8 pieces of sushi may say about S$1.50. Enter the price you paid instead.
- Android 17 can fold two reminders into one card. Tapping that card opens the app but not a meal. Open the card first, then tap a reminder.
- A food's weight has no upper limit, so a typing mistake such as 999,999 g is accepted.
- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice of light or dark differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
