# Daily Plate 0.25.1 (Android Build 36)

31 December 2026, private pilot. The diary format is unchanged, so Build 35 diaries open directly. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. Meals that use the new dishes can still be read by Build 35. If you sync a phone on Build 34 or earlier, update it before you sync again.

## What changed for users

- **More dishes.** Search finds 214 more prepared dishes, such as char siew pau, curry laksa and beef rendang. 123 come from USDA survey foods and 91 are worked out from typical recipes, so a stall's version can differ. The [sources](../decisions/food-database.md) are listed.
- **Different spellings** find the same dish, such as pau and bao or siew and siu.
- **Servings.** Dishes are counted by the bun, bowl or plate, and you can still change the grams.
- **Correcting a scan.** A wrong result can be changed to one of these dishes without another scan.
- **Goals.** Days before you first set a goal now use that first goal. If you change a goal later, earlier days keep the one they had, and a goal you clear stays cleared.
- **Editing numbers.** After you close the keyboard, tapping a number selects it, so typing replaces it. Swiping up from the large weight scrolls the page.
- **Hide names** moves to a free corner of the photo when it would cover a food's dot.
- **Packaged food** no longer has a green strip at the bottom in dark mode.

Rambutan and mangosteen are still missing. The scan service is unchanged.

## Verification

The APK has the SHA-256 `bca0a8d78fd475dba2f891341ec81b1d11321547e61570948b300b044f29f029` and was built from commit `df7f35f`. On an Android emulator with made-up data, this file installed over Build 35 and kept the meals, photo, favourite, goals and profile. Goals on earlier days, scrolling from the weight, typed weights and goals, **Hide names**, dark mode on the packaged food page and both spellings of char siu bao were checked on it.

Not tested on this file: sign-in and live scans, a real phone, the camera, barcodes, and backup and restore. The Maestro flows were not run.

Known fault: if you clear today's goal when another goal already starts tomorrow, Today shows tomorrow's goal.
