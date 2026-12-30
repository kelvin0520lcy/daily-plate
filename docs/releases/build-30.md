# Daily Plate 0.22.2 · Android Build 30

**Private pilot** · D02, D05, S04, Q01 and Q03

## Install on Android

Make an encrypted backup in **Settings → Backup & restore**. Save the password separately. Open `DailyPlate-0.22.2-arm64.apk` on an ARM64 device, choose **Update**, then check Settings for Build 30 and reopen an existing meal. This test package uses `com.kelvinlee10.dailyplate.dev` and the Build 29 test signer. Keep the installed copy if the signature check fails. Uninstalling can remove the local key. Use a same-signed forward fix or verify the backup on a separate compatible installation.

SHA-256 of the private test APK

```text
e50b71c27bdcb2753e0db9c010b80358ea1fb3ba6adf3da1211f17a2bba73545
```

## Offline capture

On both Android 15 ARM64 images, Build 29 exited after an unnamed offline capture. Each crash log reported SIGILL at offset `0x1d5cd4` in the same LiteRT library. The matching APK contains an ARM `rdsvl` instruction there. Kotlin and JavaScript exception handlers cannot recover a terminated process.

Build 30 disables XNNPACK for the bundled quantised model. It keeps the model, labels and recognition fallback. The result supports this mitigation on the tested images. It does not isolate the underlying processor feature detection issue or establish physical device performance. An exact supported name can still bypass local inference. **Enter manually** opens the diary editor without invoking the classifier.

| ARM64 emulator | Baseline | First Build 30 candidate |
| --- | --- | --- |
| Android 15, 4 KB pages | Reproduced native exit | 5 cold captures and 5 warm retakes passed |
| Android 15, 16 KB pages | Reproduced native exit | 5 cold captures and 5 warm retakes passed |
| Android 17, 16 KB pages | Passed in the previous review | 5 cold captures and 5 warm retakes passed |

Run [offline-camera.yaml](../../.maestro/offline-camera.yaml) on an isolated installation in airplane mode with a synthetic camera. The assertion waits for **Change dish** after recognition, so a brief appearance of **Retake** cannot mask an exit. The scan client no longer requests unused coordinates or regions. The server contract remains compatible. No new permissions, runtime dependencies, migrations, deployments or paid scans were required.

## Review findings

- **Recipe choice.** For a typed laksa at 577 g, Android showed 748.4 kcal, 41.2 g protein and 242.9 mg sodium for the ingredient recipe. The Singapore sample at the same weight showed 881.2 kcal, 46.2 g protein and 1,380 mg sodium. The review flags potential missing broth. Selecting the study replaces the ingredients. Returning restores the original amounts. The first candidate retained an ingredient-only note after switching. The final APK removed it.
- **Food search.** Manual search covers the offline recipe menu including nasi ayam, curry mee and kaya toast. The test checks all 37 Singapore dishes at the same weight and compares matching recipes between paths. Five names have both ingredient and whole-dish options. These are different preparations. The choice still depends on the food served.
- **Labels and spending.** On Android a 40 g label with 80 g protein could not proceed to confirmation. Correcting the label to 12 g produced 18 g protein for 60 g eaten. Price unknown survived cancelling and resuming. Blank prices still use an estimate. Zero records a free meal.
- **Interrupted edits.** Changing Android font size to 140% at review returned to Home. Resume restored the 656.6 kcal and 21.5 g of protein on a mee rebus draft. It required confirmation. Discard removed a second draft without writing a meal.
- **Goals.** A 1,380 mg estimate against a custom 1,200 mg limit gives 115% and 180 mg over. Status decisions use the full amount. A week with missing items calls the average a known subtotal and counts complete days. A recorded zero still counts.
- **Storage.** The photo list now uses two batched reads for up to 24 recent candidates. Home fetches up to three favourites. Encrypted restore shows the current dates and meal count alongside the incoming summary. File names distinguish backup, diary and summary with a sortable UTC timestamp.

### Draft lifetime

One unconfirmed manual editor draft stays in memory per open diary session. A new edit replaces it. **Resume draft** reopens the editor with the original operation ID. **Discard draft** removes it. Confirmation clears that operation after a successful save. Access expires after 30 minutes. Changing account, restarting the app process or closing the session prevents recovery. The raw camera screen and unfinished sign-in forms are outside this mechanism. The draft never enters the diary, backup, exports or sync before confirmation.

## Verification and remaining work

- `npm run check` passed 250 tests and the formatting, lint, boundary, type, contract and offline evaluation checks. SQLCipher, Java and Swift backup interoperability, 17 Deno checks, isolated PostgreSQL races, interrupted transfers and retry simulations passed. Some Deno checks overlap the main suite.
- Android walkthroughs used synthetic meals, a seeded upgrade from Build 29 and a fresh install. A price selector initially tapped the caption. The corrected accessibility label targets the field. A seasoning scroll timed out and was rerun. The recipe flow was restarted after an intervening APK installation. All [15 existing flows](build-29.md#build-a-standalone-test-apk) passed on the final APK, along with [label correction and recovery](../../.maestro/label-recovery.yaml).
- The APK signature and version were checked. The [release source map check](../../tools/check-release.mjs) covered 1,500 modules. The production dependency audit still reports 22 moderate and two high findings. The two high-rated packages, `css-select` and `domutils`, were absent from the release JavaScript map. Re-audit before promotion.
- The [existing regional image results](build-28.md#new-paired-photographs) remain the latest paired estimates. No new image accuracy, latency or provider cost claim follows from these changes. Test real retail barcodes, physical ARM64 devices, live sign-in and sync, and camera behaviour under local lighting before wider testing. The independent weighed evaluation and [human pilot](../pilot.md) remain open. No production signing or release was performed.
