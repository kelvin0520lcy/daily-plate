# Daily Plate 0.26.0 (Android Build 37)

31 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. This version changes the diary database, so an older version can't open the diary afterwards.

If you sync more than one phone, update all of them. Once a diary passes about 4 MB, Build 36 and earlier can't read its cloud copy.

## What changed for users

- **Large diaries.** Backup and sync no longer stop at about 900 photo meals. A backup file above 16 MB, or with more than 5 MB of records, needs Build 37 or later to restore.
- **Leaving the app** during a scan keeps the photo. If Android drops the connection, **Try again** sends it once more. After a short absence the scan should simply finish.
- **Unfinished meals** are kept for a day if Android closes the app. **Resume draft** on Home brings back the photo, weights and price. They are not part of backups or sync.
- **Offline local dishes** now include their gravy, sambal, oil and salt, so calories and sodium are closer to published figures. This covers laksa, nasi lemak, curry mee, chicken rice, char kway teow and others.
- **Oil and gravy.** After a scan you can say there was less or extra. It is optional and only shows when the food has some. The change is a [rough adjustment](../decisions/oil-and-prices.md).
- **RM prices.** Photo meals can be priced in RM, and new meals start in the currency of your budget. Saved meals keep their price and currency. Price has its own line on the photo screen.

## Service changes

The `sync_parts` migration, which syncing a diary above about 4 MB needs, was applied to the testing project on 31 December 2026. Sync with Build 37 has since been tried on a phone and was reported working. A diary above 4 MB hasn't been tried.

The scan function was updated the same day to version 14, which settles the cost of a scan when the phone disconnects. A scan with a short switch to another app was then tried on a phone and reported working. The recorded cost of a dropped scan hasn't been checked. Version 13 is the rollback.

## Verification

The APK has the SHA-256 `2dab92a168703159266c8b51b04727a24adbf8d208b1d6841ce719c999d3cb37` and was built from commit `073ad8e`. On an Android emulator with made-up data, this file installed over Build 36 and kept everything, including S$ prices. These were checked on it:

- An estimate with a changed weight, price and oil choice, and a half-typed meal, came back after Android closed the app. Each was saved once.
- A 16.2 MB encrypted backup was saved and restored. A Build 36 backup was also restored, with an unfinished meal waiting.
- RM budget and prices, the oil and gravy choice, the laksa rows, and a small screen with large text.
- Leaving the app for 40 seconds during a scan dropped the connection, and the photo stayed with **Try again**, also after a restart.

The emulator check didn't cover returning to a scan that is still running, cloud sync, a real phone, the camera and barcodes. The first two were later tried on a phone, as described above. The Maestro flows were not run.

Known faults:

- If you clear today's goal when another goal already starts tomorrow, Today shows tomorrow's goal.
- The keyboard covers the suggestions under **Change dish** until you close it.
