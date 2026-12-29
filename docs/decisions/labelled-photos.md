# How saved meals show ingredients

Build 29 · S04, D05 and Q03

A photo can help someone recognise a repeat order even when the scan cannot reliably locate the individual ingredients. On a fried chicken rice plate, the egg marker pointed at the anchovies and one label fell outside the image. Moving the labels around the screen cannot correct a bad location.

## Display

Show the unobstructed thumbnail beside the summary. Tapping it enlarges the image. List ingredients in meal order with grams, energy and protein. Each row opens additional nutrient information. On small screens and at large text sizes the values wrap below the name.

The scan review and diary history both render from the foods, including when every position is missing. Use a stable ingredient ID during edits. Recompute each row from its current amount. The uncertainty flag can still prompt someone to check a food. Coordinates have no effect on the view. The legacy placement code is retained under `eval/legacy-pins` for offline comparisons only.

## Compatibility and recovery

Migration 7 added optional labels to `meal_photos` in Build 24. The existing 224-pixel thumbnail and optional metadata stay in the same transaction as the meal. Previously saved points can remain in the database. New labels use `point: null` and retain only the uncertainty flag for up to eight foods. The image never needs to be uploaded again to view the breakdown.

Encrypted backup and sync keep the existing photo format and validation. Plain JSON and CSV exclude photos. No schema, permission, dependency or service change is required. Keep a pre-upgrade encrypted backup. Restore it on a compatible clean installation if rollback is necessary.

## Verification

Run the camera UI tests and the [Android photo review flow](../../.maestro/photo-review.yaml) on an isolated diary. Check that all rows remain accessible, inspect a nutrient, enlarge and reduce the image, confirm the meal, restart offline and reopen it. Verify that the same foods appear and no positioning controls return.
