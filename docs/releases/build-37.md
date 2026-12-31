# Daily Plate 0.26.0 (Android Build 37)

31 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. This version changes the diary database, so an older version can't open the diary afterwards.

If you sync more than one phone, update all of them. Once a diary passes about 4 MB, Build 36 and earlier can't read its cloud copy.

## What changed for users

- **Large diaries.** Backup and sync no longer stop at about 900 photo meals. A backup file above 16 MB, or with more than 5 MB of records, needs Build 37 or later to restore.
- **Leaving the app** no longer cancels a scan. If Android drops the connection, the photo stays with **Try again**.
- **Unfinished meals** are kept for a day if Android closes the app. **Resume draft** on Home brings back the photo, weights and price. They are not part of backups or sync.
- **Offline local dishes** now include their gravy, sambal, oil and salt, so calories and sodium are closer to published figures. This covers laksa, nasi lemak, curry mee, chicken rice, char kway teow and others.
- **Oil and gravy.** After a scan you can say there was less or extra. It is optional and only shows when the food has some. The change is a [rough adjustment](../decisions/oil-and-prices.md).
- **RM prices.** Photo meals can be priced in RM, and new meals start in the currency of your budget. Saved meals keep their price and currency. Price has its own line on the photo screen.

## Service changes

Syncing a diary above about 4 MB needs the `sync_parts` database migration. The scan function also has an update that settles the cost of a scan when the phone disconnects. The app works without either, but a larger diary then stays on the phone only.
