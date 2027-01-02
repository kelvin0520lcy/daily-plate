# Daily Plate 0.33.0 (Android Build 46)

2 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal, your reminder times, the light or dark choice and the name you give the app. The diary, backup and sync formats are the same as in Build 45, and there are no new permissions.

## What changed for users

These come from a review of Build 45 by Codex.

- **Pick a time** on a reminder now reminds you at exactly the time you pick, and the meal time stays as it was. Before, 8:42 with 10 minutes before came at 8:32.
- **Reminded at 12:20** shows beside a meal once its reminder has come.
- **Settings** shows only your name and **View profile**. Your year of birth, height and weight are on the profile page.
- **Your name** has its own short page, with **Save name** and **Remove name**. It can have up to 30 characters, and a longer one is explained instead of being cut. Deleting your body details keeps your name.
- **Food search.** "Eggs", "potatoes" and other common plurals find the same foods as one of them.
- **Log again** says **Will add RM 2.50** instead of **Last price**, because saving counts the price again.

## Fixed

- A snack changed to lunch now stops a lunch reminder set earlier that day.
- A name that couldn't be saved no longer leaves the other profile details half saved.
- The greeting's new day starts at 5 am on days when the clocks change too.
- The hairline gap above the torn edge of the receipt on Today is gone.

## Verification

This build was made from commit `bdd861d` and checked on Android 15 and 17 emulators with made-up data, signed with a throwaway key.

- Updating from Build 45 kept everything, including the name, a dark choice and a postponed lunch. A Build 45 backup restored, and Build 45 was refused over this build.
- Times picked from a reminder came exactly then, once. A time that had passed was explained. **Reminded at** was right and survived a restart.
- A snack changed to lunch stopped the lunch reminder. Lunch set again after it was recorded still came.
- Chinese, Tamil and emoji names saved and showed on Android 17, and the 30-character limit counted a joined emoji as one.
- Plural search, both prices in **Log again** at 140% text, and the receipt's edge in light and dark were right.
- On Android 17 with 16 KB pages, it opened and worked.

The signed file (SHA-256 `bcbcd284a1498045e27b7e32ded42ac774a9307c929c2e0b0b24a975b2655b16`) then passed a short check as an update over the signed Build 45. Kelvin tried it on a phone and found it good and usable. A separate review of the signed file by Codex, on an Android 15 emulator, found no crash or lost meal.

Not tested: Android versions other than 15 and 17 on the emulator, sign-in, cloud sync and live scans. The Maestro flows were not run.

Known faults:

- All meals share one notification. When a second reminder comes before you act on the first, it replaces it, so only the later meal has buttons. The app still shows both as reminded. Codex's review found this.
- On a 360 × 640 dp screen, the keyboard covers **Save name**. Closing the keyboard shows it again.
- With three navigation buttons, their icons can be hard to see on the Android 15 emulator when the choice of light or dark differs from the phone's mode. They were right on Android 17, and Android's Camera app showed the same on that emulator.
- The strip behind those buttons doesn't dim while the app asks whether to leave without saving.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
