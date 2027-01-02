# Daily Plate 0.34.0 (Android Build 47)

2 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times, the light or dark choice and the name you give the app.

The diary changes for meals logged from memory, so Build 46 can't open it or restore a backup that has such a meal. If you sync, update every phone. There are no new permissions.

## What changed for users

These come from Kelvin's own use of the app.

- **Japanese food.** Search finds 83 more dishes, such as chicken katsu curry, gyudon, oyakodon, sushi, ramen, udon and takoyaki. Rice is a separate food in the rice dishes, so you can change how much you ate. The values come from USDA records and [our own recipes](../decisions/food-database.md).
- **Forgot the photo?** In **Add a meal**, pick one of your usual dishes or search for one. Say if it was small, normal or large, and how much of the rice you ate. It is saved as an estimate [from memory](../decisions/log-from-memory.md) with a likely range of calories.
- **Shorter wait.** A reminder now has **In 10 min**, **In 30 min** and **Pick a time**. Android shows three buttons at most, so **In 1 hour** is gone. **Pick a time** starts an hour ahead instead.
- **Eating now?** A reminder you postponed comes back with **Take a photo**, **Already ate** and **In 10 min**.

## Fixed

- **Save name** stays above the keyboard on small screens, and the keyboard's tick saves the name.
- Udon soup had too little sodium. Meals you already saved keep their numbers.

## Verification

Not checked on Android yet.

Known faults:

- All meals share one notification. When a second reminder comes before you act on the first, it replaces it, so only the later meal has buttons. The app still shows both as reminded.
- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice of light or dark differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
