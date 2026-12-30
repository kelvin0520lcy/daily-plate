# Daily Plate 0.23.0 (Build 32)

30 December 2026, private pilot. The diary format is unchanged, so Build 30 and 31 diaries open directly. Follow the [installation steps](../../README.md#install-on-android).

## What changed for users

- **Today** rounds calories and shows how much of each goal is left.
- **Meal estimate** keeps the portion controls near the top, with **Confirm meal** always in reach.
- **Dates** come from a calendar instead of typed text, and the date a meal will be saved to is always shown.
- **Mistakes** are easier to recover from. Leaving a changed meal asks first, and a deleted meal can be undone.
- **Goals** point to the field that needs correcting.
- **Progress** draws each day's goal on the chart.
- **Saved meals** use readable names, and search matches words in any order.
- **Food search** and **Change dish** tolerate small spelling mistakes, such as `chiken rice`.
- **Camera access** that was refused now has a button to the phone's settings.
- **Offline recognition** loads its model once per session, so later photos start sooner.

## What changed in the code

- The screens that had grown past 500 lines were split. Navigation moved out of the diary feature into `shell/`, and the photo scan has its own hook, `useMealAnalysis`.
- `platform/` and `features/capture/` are grouped by responsibility. See the [source map](../architecture.md#source-map).
- `npm run build:apk` builds and checks the standalone APK.

## Scan service

The testing service moved to GPT-6.1 Terra with a new prompt on 30 December 2026. In the [benchmark](../decisions/recognition-model.md) it named 67 of 79 held-back dishes, up from 44, and takes 4 to 7 seconds per scan instead of 2 to 3. Two signed-in scans from the app ran on it the same day. The change is on the server, so Build 30 and 31 use it too.


## Verification

The APK has the SHA-256 `e6cc2bc429ee234651c69e73374a710b2ea61686a55f0b465b0e6132fe330cb4`. On an Android emulator this file installed over the original Build 30, kept the diary, saved an offline estimate and reopened after a restart with a clean log.
