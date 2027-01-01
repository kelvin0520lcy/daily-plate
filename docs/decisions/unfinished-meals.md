# Keeping scans and unfinished meals

Accepted for Android 0.26. D02, D05 and S04.

**Scans.** Opening another app no longer cancels a scan. Only Cancel, Retake or closing the page does. Android stops timers while the app is in the background, so a time limit that ends late gives a waiting reply 5 more seconds. Android 14 and later [freezes a cached app after 10 seconds and closes its connections](https://source.android.com/docs/core/perf/cached-apps-freezer). A scan lost that way keeps its photo and offers **Try again**. Nothing is sent again without a tap.

**Cost.** The scan function now ignores a phone that hangs up once the scan is reserved. It finishes within its own 25 seconds and settles. Before this, an unsettled scan held its highest possible cost until the end of the month. The function has to be deployed for this to take effect. Older builds work with it.

**Unfinished meals.** Schema 9 adds a single row, `unfinished_meal`, to the encrypted diary file. It holds a typed draft, or the photo with its result and changes. It is written when the app is left, and again if a scan finishes after that. Saving or discarding the meal deletes it, and it expires after a day. Home shows its name and weight under the week strip, with **Resume** and **Discard**, so both are on screen on a small phone. Discard can be undone for a few seconds. There is only one row, so a photo meal replaces an older typed draft if Android closes the app.

The row can hold the full square crop, which was only in memory before. It stays out of exports, backups and sync. Bump `format` in `features/diary/pending.ts` when the stored shape changes, and an older draft is dropped. Builds before schema 9 refuse the diary, so back up before installing.

An open packaged food scan is not kept if Android closes the app.
