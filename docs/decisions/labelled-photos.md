# Labelled diary photos · Build 24

S04, D05 and Q03. A saved diary photo should open without sending another image to the scan service. The existing private 224-pixel thumbnail stays unchanged. Store a small overlay separately so names, weights, energy and protein render at the device's text size and can reflect a corrected serving. This is an in-app view, not an exported annotated JPEG.

Local migration 7 adds nullable labels to meal_photos. A label is a nullable point in crop percentages and a flag for uncertain identification. Store up to eight in confirmed ingredient order, including marker corrections. The photo and labels share the meal transaction, ownership and deletion. Neither the temporary region masks nor the original full-size image is retained. A name or membership change clears the overlay to prevent stale positions. Existing entries without points retain their previous view. Favourites retain their original thumbnail format.

The encrypted snapshot accepts optional labels, checks the count against the meal and rejects out-of-bounds coordinates. Backup, recovery and sync carry the meal photo and labels together. Plain JSON and CSV omit them. No server migration, new permission or service is needed. Older clients reject the extra encrypted snapshot field. Update all devices before enabling sync on this version. Make a pre-upgrade backup and keep its password. A rollback requires a compatible pre-upgrade backup and a separate clean installation. Never downgrade a live database.

Run the photo-review flow on an isolated Android test diary. Place a marker, confirm, restart offline, open the meal and inspect the marker, then delete the test entry. Run the database and sync tests for restore, deletion and failed writes.
