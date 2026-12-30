# Phase 12 · Encrypted recovery

D05 and Q03 · Daily Plate 0.12.0, Android build 13. A user can recover a diary and retained meal thumbnails on a different installation without the original device key, scan account or network. See the [format decision](../decisions/encrypted-backups.md) for limits and platform dependencies. No permission, database migration, backend deployment or additional service cost.

## Reproduce the Android check

Use two disposable offline emulators with synthetic data. A confirmed restore replaces the destination diary.

1. Save a meal in build 12. Install the signed build 13 APK over it. Check the original energy and protein before making changes.
2. On the source, include a photographed meal saved as a favourite, manual entries and a goal. Create an encrypted backup under Settings. Store the test passphrase separately. Wait for successful file verification. Move only the .plate file to the second emulator.
3. On the destination, select the file. Try a wrong passphrase. Check the error and cleared field. Retry with the original passphrase and compare the preview with the source. Stop here on a real diary.
4. On the disposable destination, choose **Replace diary**. Compare totals and goals. Force-stop and reopen, then tap the thumbnail in Meals. Cancel the review and verify the meal count is unchanged.

Build 13 passed this sequence. The preview showed 3 meals, 2 photo links (one image used for a meal and a saved order), 2 saved orders and 1 goal record. Home showed 1,086.4 kcal, 84.2 g protein and approximately S$15.25. The restored chicken rice opened at 606.4 kcal and 48.2 g protein. Cancelling left three entries. The source emulator showed an Android system UI timeout at startup. Dismissing it allowed the fixture to run.

## Regression and recovery

- Run `npm run check`, `npm run test:cipher` and `sh tools/test-portable.sh`. Run the scan checks in the offline workflow. All six checked-in Maestro flows passed on Android across the two fixtures. The file picker sequence above was checked manually.
- Keep the current diary and last verified backup if export fails. Check free space, folder access and the 16 MB payload and 5 MB record limits. JSON alone cannot preserve photos. A failed unlock requires the correct passphrase and an intact file. If the preview expires, select the file again and verify its contents before confirming.
- Swift and Java exchanged synthetic backups on macOS. Physical phones, third-party file providers and the iOS app picker still require testing. Large archives beyond the current limits and cloud synchronization remain future work. This pilot does not establish regulatory compliance.
