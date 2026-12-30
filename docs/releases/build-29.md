# Daily Plate 0.22.1 · Android Build 29

**Private pilot** · Phase 20 follow-up · D02, D05, S04, Q01 and Q03

Photo review now uses a single ingredient table in new scans and saved meals. Bad coordinates can no longer pin an egg to the anchovies. The [photo display decision](../decisions/labelled-photos.md) describes how the app reads old diaries without migrating them. The previous [12-photo evaluation](build-28.md#new-paired-photographs) still applies. This update does not change the model, quota, server, permissions or database format.

## Install on Android

1. In **Settings → Backup & restore**, save an encrypted backup and keep its password separately.
2. Open `DailyPlate-0.22.1-arm64.apk` on an ARM64 Android phone and choose **Update**. Check **Settings** for 0.22.1 · Build 29. The pilot uses `com.kelvinlee10.dailyplate.dev` and the same test signer as Build 28.
3. Open an older meal with a photo. Enlarge the photo, reduce it again and tap an ingredient to see its other nutrients. This works offline.
4. To check the new review, photograph a plate or select a gallery image. Check the name, change one portion and verify its row and the totals. Cancel to discard the draft. To test persistence, confirm a test entry with **Keep photo with meal** selected and reopen it after a restart.

If Android rejects the signature, keep the installed copy. Uninstalling or clearing storage can remove the diary key. Use a same-signed forward fix or verify the backup on a separate compatible installation. A confirmed restore replaces that installation’s diary.

SHA-256 of the private APK

```text
339c15893f444ada6caf574426a74e1c4a2507ff035069691edd5e5d8ef099b1
```

## Review findings

| Observation | Change and verification |
| --- | --- |
| One label fell outside a seven-ingredient plate and the boiled egg pointed at the anchovies. | The UI reads food amounts directly. A simulated response reproduced the seven items with overlapping and missing positions. Tests check the individual contributions, edits and removals. Two history tests cover old photos without labels and with duplicate coordinates. |
| A dish recognised by the camera was missing from manual search. | Both paths use the regional catalogue. Manual entry for **mi rebus** returned a 582 g serving, 656.6 kcal and 21.5 g protein on Android. |
| A replacement could keep a previous barcode or dish association. | Replacement clears stale item links and price hints. Tests cover the switch. Nutrient fields display rounded values while calculations retain the underlying precision. |

The manual Android walkthrough included gallery import with a chicken rice dish hint, photo zoom, row inspection, changing portions, cancellation and reopening saved nasi lemak offline after restarting. Larger text at 140% used stacked values. Changing the system font size while reviewing a draft restarted the Android activity and discarded the unconfirmed draft. Set the font size before starting a meal. Confirmed entries survived.

## Verification

- `npm run check` passed 236 tests across contracts, app and core logic, SQL storage, UI, evaluation and gateway suites. Formatting, lint, dependency boundaries, types and offline replays passed.
- SQLCipher rejected the wrong key and recovered the original data. Java and Swift backup interoperability, 17 Deno contract and scan checks, disposable PostgreSQL identity and quota checks, and interrupted upload and response simulations passed. Deno repeats some checks in the main suite.
- The 15 Android flows cover fresh installation and upgrade on two disposable emulators in airplane mode. The portion flow initially failed because it assumed the serving controls were visible beside the totals. After explicitly scrolling, it verified 275 g for the adjusted plate, 207 g at three quarters, 138 g at half and 412 g after undo.
- The release signature, package, version and disabled Android auto-backup were verified. The [release check](../../tools/check-release.mjs) examined 1,496 Metro sources. It found no test fixtures or legacy placement modules. `npm audit --omit=dev` reported 22 moderate and two high findings. The high-rated packages, `css-select` and `domutils`, were absent from this JavaScript bundle. Re-audit before promotion. A module list cannot clear every native or build dependency.

The seven-ingredient regression uses synthetic data based on the reported meal. No private meal photo was uploaded for this review. There were no new paid scans or live account operations. Physical devices, hosted sync and recovery, and the independent measured-meal and human pilot [release criteria](../pilot.md) remain open.

## Build a standalone test APK

Start with the [local prerequisites](../../README.md#run-locally) and a clean checkout with dependencies installed. The generated Android project uses a development signing key. A different machine may produce a different signer.

```sh
export NODE_ENV=production
cd apps/mobile
npx expo prebuild --no-install --platform android
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a \
  -Pandroid.enableMinifyInReleaseBuilds=false \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=false --max-workers=3
cd ../../..
node tools/check-release.mjs
```

The output is `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`. Verify the manifest and signer before installing. Keep the APK, source map and signing material private.

For the [Maestro flows](../../.maestro), use isolated offline emulators with synthetic data. The upgrade path starts from a Build 28 diary containing Toast. The fresh install starts empty. Run flows in the order below. The seed and empty state matter for daily totals and deletion checks.

| Upgrade | Fresh install |
| --- | --- |
| version → account → phase2 → recent → phase3 → portions → no-camera | photo-review → local-recipe → seasoning → regional → diary → phase6 → ingredient → privacy |
