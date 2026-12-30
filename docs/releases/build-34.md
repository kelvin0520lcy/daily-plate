# Daily Plate 0.24.0 (Android Build 34)

30 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

This version adds a profile to the diary database, so an older version can't open the diary afterwards. Make an encrypted backup first.

If you sync more than one phone, update all of them before you save a profile. Build 33 and earlier can't read a backup or cloud copy that contains one, and report it as a passphrase problem.

## What changed for users

- **Numbered ingredients.** After a GPT photo estimate, small dots on the photo match the rows of the ingredient table. Tap a dot or a row to highlight both, and drag a dot that is in the wrong place. Offline estimates have no dots.
- **Profile.** Enter your age, height, weight, activity and fitness goal under Settings to see estimated daily needs. You can copy them into your goals, check them and then save. The [formulas and sources](../decisions/profile-estimates.md) are published, and some people get no estimate for safety.
- **Backup and sync** include the profile, encrypted. JSON and CSV exports leave it out.

## Scan service

Ingredient positions were deployed to the testing service on 30 December 2026. In the [position test](../decisions/ingredient-dots.md) 266 of 276 dots landed on the right food. No signed-in scan from the app has used them yet.
