# Daily Plate

Daily Plate is an offline-first food diary for tracking nutrition and spending. Photograph a meal, check the estimated ingredients and portions, then confirm it. You can also enter food manually or repeat a saved meal without scanning it again.

**Android pilot · 0.22.1 · Build 29** &nbsp; [Run locally](#run-locally) · [Previous accuracy results](docs/build-28.md) · [Architecture](docs/architecture.md)

| Today | Meal review | Weekly progress |
|:---:|:---:|:---:|
| ![Today showing sodium, calorie and protein goals and spending](docs/screenshots/home.png) | ![Chicken rice photo with five ingredients and their weights, calories and protein](docs/screenshots/portions.png) | ![Weekly protein chart and averages for two logged days](docs/screenshots/progress.png) |

*Build 29 on Android with sample meals. [Chicken rice photo](https://commons.wikimedia.org/wiki/File:Hainanese_chicken_rice_in_Singapore_-_20140213.jpg) by RM Bulseco, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped and resized.*

Photo review now lists all ingredients below the picture. The same view works for meals saved with older versions. Manual search includes regional servings. Replacing a food clears stale barcodes, photo labels and price hints.

## Log a meal

1. **Capture.** Tap the centre camera to take or choose a photo. Add a dish name if you know it, or leave the field blank for automatic recognition.
2. **Review.** Check the dish name and each ingredient’s estimated weight, calories and protein. Tap a row for more nutrients or tap the photo to enlarge it. If you ate half the plate, choose **Half plate** to scale the whole meal. If the scan lists broth separately, choose **None**, **Half** or **All**. Removing the other ingredients keeps the amount you drank.
3. **Correct.** Open **Adjust ingredients & price** to change quantities, compare supported Singapore recipes or enter the actual price. When typing a single ingredient offline, choose the exact preparation and check the 100 g reference. If the estimated volume of a bowl of noodle soup conflicts with its ingredient weights, review the adjustment or tap **Use original photo estimate**. Label transcription requires at least one nutrition value. A blank price uses an estimate. Enter zero for a free meal. If GPT chose the wrong dish, **Change dish** replaces its ingredients with a local recipe or favourite without another upload.
4. **Confirm.** Choose **Keep photo with meal** to reopen the thumbnail and ingredient table offline. Only **Confirm meal** writes the draft to the diary.

**Photo estimates can be wrong even when the total weight looks plausible.** In a [weighed regional meal check](docs/build-25.md#weighed-regional-photo-checks), the first scan matched a 300 g serving exactly but identified chicken porridge as coconut rice. The [subsequent six-photo check](docs/build-26.md) averaged 118.7 g absolute error, including a 360 g overestimate for soup. [Build 27](docs/build-27.md) reduced the average error to 99.7 g on those same six saved responses. Only the soup changed and it was still 246 g too high. Check the food name and amount before relying on the nutrient totals.

### Regional dishes

Type a local name before taking the photo or use **Change dish** during review. Build 28 includes 37 Singapore dish references adapted from [Yeo et al., Foods 2021](https://www.mdpi.com/2304-8158/10/7/1659) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Names, units and serving sizes are adapted for the diary. For example, **mee siam** now has its own published serving instead of using a generic fried noodle recipe. A Singapore sample describes one preparation. Adjust the serving to yours. Saved meals with the same name take priority offline.

For **pisang goreng**, **bihun goreng** and **chicken satay**, the app also offers Malaysian food references. If a supported name you supplied differs from GPT’s guess, you can replace the draft without sending another photo. For a counted satay photo, only use the chicken option if the meat and stick count match. It changes the meat alone. Check sauce and sides separately. **Undo portions** restores the scan.

**Private testing only.** In the [12 new weighed atlas scans](docs/build-28.md#new-paired-photographs), four drafts fell within 20% of the reference weight. Only one also identified the dish precisely. Check the dish before adjusting its size. The [offline evaluation guide](eval/README.md) explains how to record both outcomes separately.

## Daily tracking

- **Home** shows calories, protein and spending against your goals. Open **More nutrients** for intake guidance and missing values. Set separate SGD and MYR budgets under **Edit goals**.
- **Meals** searches favourites, recipes, recent entries and photos. Tap a recent meal to review a new copy. The payment date follows the new diary day. Changing a repeated meal leaves the saved version intact.
- **Progress** compares energy and protein across the week. Each nutrient average uses days with data for that nutrient. Select **Protein** to check progress against the goal in effect each day. Days with incomplete protein coverage are excluded from the goal count. Tap a day to open its diary.

## Privacy and recovery

The device diary works without an account or internet connection. Each signed-in account has a separate encrypted diary. Signing in, enabling sync and allowing automatic GPT analysis are separate choices.

| Option | What happens |
| --- | --- |
| Offline recognition | Android suggests supported dishes on the device. Manual entry and saved meals remain available when recognition fails. |
| GPT analysis | Once enabled, the photo crop and optional dish name go through Supabase to OpenAI. Approved accounts get 30 attempts per Singapore day by default. An operator can raise a specific account to 60. All accounts share the US$5 monthly cap. With automatic analysis enabled, tap **Settings → Check scan limit** to check remaining attempts without uploading a photo. [Quota controls](docs/decisions/account-scan-limits.md). Disable it in **Settings → Turn off GPT analysis**. |
| Encrypted sync | Sign in to the same account on both devices and use the same sync passphrase under **Settings → Cloud sync**. Independent changes merge. Review conflicts before choosing a version. Deletions sync too. |
| Backup and restore | Create an encrypted `.plate` file in **Settings → Backup & restore** before upgrading or changing phones. It includes retained photos. Turn off sync before restoring. A confirmed restore replaces local data. |

Keep a separate backup even when sync is enabled. **More data options** contains unencrypted JSON and CSV exports, which exclude photos. [Backup guide](docs/phase-12.md) · [Account isolation](docs/decisions/account-isolation.md) · [Sync and recovery](docs/phase-14-sync.md)

## Run locally

Use Node.js 24.24.0, npm and a native Expo build. Android requires JDK 17 and the Android SDK. For iOS, use macOS with Xcode and CocoaPods. **Expo Go lacks SQLCipher**, which the diary needs to unlock storage.

Run these commands at the repository root. The SQLCipher check uses a C compiler on macOS or Linux and OpenSSL development headers on Linux.

```sh
nvm install
npm ci
npm run check
npm run test:cipher
```

Start an emulator or connect a development device, then run `npm run android` or `npm run ios`. Use `npm start` for later Metro sessions. Rebuild the native app after changing native dependencies or config plugins. The offline diary needs no backend credentials.

<details>
<summary>Build a standalone Android test APK</summary>

From a clean checkout with dependencies installed, run the following commands on a configured Mac or Linux machine.

```sh
cd apps/mobile
npx expo prebuild --no-install --platform android
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a \
  -Pandroid.enableMinifyInReleaseBuilds=false \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=false --max-workers=3
adb install -r app/build/outputs/apk/release/app-release.apk
cd ../../..
npm run test:device
```

The generated APK uses a development signing key and a development app ID. Use an isolated ARM64 emulator with a fresh install and Maestro on PATH. The device flow writes and deletes synthetic records. It never clears application data. Turn off connectivity on the test target to verify cold starts. See [Phase 1 evidence and rollback](docs/phase-1.md).

</details>

After a standalone release build, run `node tools/check-release.mjs` from the repository root. This checks the local Android release source map for the expected entry points, private test modules and flagged parser or tooling dependencies. Keep the map private. Verify the APK signature, permissions and version separately.

## Development

Start at the [route](apps/mobile/app/index.tsx) and [startup code](apps/mobile/src/bootstrap/Startup.tsx). The [mobile features](apps/mobile/src/features) own screen behaviour. [Shared TypeScript calculations](packages/core/src/index.ts) are independent of [SQLite storage](apps/mobile/src/platform/database.ts). The [scan function](supabase/functions/scan) handles model calls and quota checks.

| Task | Guide |
| --- | --- |
| Add a feature | [Contributor guide](AGENTS.md) · [Architecture](docs/architecture.md) |
| Verify a change | [Test protocol](eval/README.md) · [Android walkthrough](docs/build-28.md) |
| Configure optional services | [Testing backend](docs/decisions/testing-backend.md) · [GPT analysis](docs/decisions/automatic-analysis.md) · [Cloud sync](docs/decisions/cloud-sync.md) |
| Review a release | [Roadmap](docs/roadmap.md) · [Build history](docs/build-history.md) · [Delivery and recovery](docs/delivery.md) · [Pilot criteria](docs/pilot.md) · [Local trial report](eval/README.md#fourteen-day-review) |

Run `npm run check` before review. CI uses synthetic cases and makes no live model calls. Kelvin controls deployment to testing and production.
