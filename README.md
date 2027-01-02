<h1 align="center">
  <img src="docs/screenshots/icon.png" width="72" alt=""><br>
  Daily Plate
</h1>

<p align="center">
  An offline-first food diary for Android. Photograph a meal, check the portions, and see calories, protein and spending against your own goals.
</p>

<p align="center">
  <a href="https://github.com/kelvin0520lcy/daily-plate/actions/workflows/check.yml"><img src="https://github.com/kelvin0520lcy/daily-plate/actions/workflows/check.yml/badge.svg?branch=main" alt="Checks"></a>
</p>

| Today | Photo estimate | Food by weight | Progress | Meals |
|:---:|:---:|:---:|:---:|:---:|
| ![Calories left on a plate, a receipt with the goal and budget, and two meals](docs/screenshots/home.png) | ![Chicken rice photo with food names and grams, the total, and a note asking about the chilli sauce](docs/screenshots/estimate.png) | ![180 g of cooked chicken breast with its nutrients](docs/screenshots/weight.png) | ![Average energy with a weekly chart coloured by time of day and a goal line](docs/screenshots/progress.png) | ![A favourite meal with its nutrients and recent meals](docs/screenshots/meals.png) |

<sub>Version 0.35.0 with sample data, rendered from the app's own screens in a browser preview. Fonts differ slightly on a phone, and the names, positions and weights on the photo were entered by hand, not scanned. [Chicken rice photo](https://commons.wikimedia.org/wiki/File:Hainanese_chicken_rice_in_Singapore_-_20140213.jpg) by RM Bulseco, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped and resized.</sub>

**Status:** private Android pilot, version 0.35.0 (Build 48). See the [release notes](docs/releases/build-48.md).

## Contents

- [Features](#features)
- [Install on Android](#install-on-android)
- [Accuracy](#accuracy)
- [Privacy](#privacy)
- [Development](#development)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Food data](#food-data)

## Features

- **Meals of the day.** Every day lists breakfast, lunch and dinner, and says when one is not recorded. Supper, snacks and other meals appear once they are logged. The time suggests which one it is, and one tap [changes it](docs/decisions/meal-kinds.md).
- **Photo estimates.** Take or choose a photo to get a list of ingredients with grams, calories and protein. Correct the dish, choose how much you ate or edit any ingredient before you confirm.
- **From memory.** Forgot the photo? Pick one of your usual dishes or search for one, then say how big it was and how much of the rice you ate, or how many pieces. It is saved as an estimate with a [likely range](docs/decisions/log-from-memory.md).
- **Works offline.** The diary, 246 everyday foods, 281 prepared dishes, 20 Japanese rice bowls and curries, 37 weighed Singapore dishes and a small on-device classifier need no connection or account.
- **Nutrients by weight.** Type a food and its grams, raw or cooked, and the nutrients follow. Protein powders count in scoops.
- **Quick repeats.** Reuse a recent meal or a favourite with its portions and price. Leftovers can be marked **Already paid**, so they add no spending.
- **Barcodes.** Scan a packaged food you have logged before and its label comes back. New barcodes are looked up on Open Food Facts for you to check, and if it has no label you add it once.
- **Names on the photo.** Each scanned food is named where it sits on the plate. Tap a name to change the weight with a ruler, rename it or move its dot.
- **Profile.** Enter a few body details and a fitness goal to get suggested daily targets. The [sources and limits](docs/decisions/profile-estimates.md) are listed.
- **Your name.** Add a name or nickname in Profile and Today greets you once a day. It is optional and [stays on the phone](docs/decisions/preferred-name.md).
- **Goals.** Set daily targets for energy, protein and other nutrients, with separate SGD and MYR budgets. Progress shows each week against them.
- **Honest gaps.** Missing nutrients stay marked as unknown. They are never counted as zero.
- **Light or dark.** Follow the phone, or [choose one in Settings](docs/decisions/appearance.md).
- **Reminders.** Optional meal reminders at your usual times or planned for each day, on time or up to 30 minutes before. They stay quiet once that meal is recorded. Android only. [How they work](docs/decisions/meal-reminders.md).
- **Your data.** The diary is encrypted on the phone, with optional encrypted backups and sync.

## Install on Android

1. In your current version, open **Settings → Backup & restore** and create an encrypted backup. Keep its password somewhere else.
2. Open the APK on a 64-bit ARM phone and choose **Update**.
3. Check that **Settings** shows Build 48 and that an older meal still opens.

If Android reports a signature conflict, keep the installed app. Uninstalling it removes the key that unlocks your diary.

## Accuracy

Treat every estimate as a starting point and check the dish and portion before you confirm. Sauces, oil and hidden ingredients are the hardest to judge from a photo.

The [photo benchmark](eval/README.md#photo-benchmark) compares estimates with published photos of known weight. The [recognition model decision](docs/decisions/recognition-model.md) lists the results for the current scan model. In that test 43 of 89 weighed photos landed within 20% of the true weight.

## Privacy

| Option | What leaves the phone |
| --- | --- |
| Offline diary and profile | Nothing |
| [Photo analysis](docs/decisions/automatic-analysis.md) | The cropped photo and optional dish name go through Supabase to OpenAI. Off until you sign in for it |
| [Barcode lookup](docs/decisions/packaged-foods.md) | The number of a barcode this phone does not know goes to Open Food Facts. Happens when you scan one, or tap to look up typed digits |
| [Cloud sync](docs/decisions/cloud-sync.md) | An encrypted copy of the diary and profile that only your passphrase can open |
| [Encrypted backup](docs/decisions/encrypted-backups.md) | A `.plate` file, saved where you choose |

JSON and CSV exports are not encrypted and leave out photos.

## Development

You need Node.js 24.24, JDK 17 and the Android SDK. The app uses SQLCipher, so it runs as a native build and not in Expo Go.

```sh
git clone https://github.com/kelvin0520lcy/daily-plate.git
cd daily-plate
nvm install
npm ci
npm run android   # with an emulator running or a phone connected
```

The offline diary needs no credentials. To use online scans, follow the [scan service guide](docs/decisions/testing-backend.md).

| Command | Purpose |
| --- | --- |
| `npm start` | Start Metro for an installed development build |
| `npm run check` | Format, lint, module boundaries, types, contracts, tests and offline evaluation |
| `npm run test:ui` | Screen tests only |
| `npm run test:cipher` | Database encryption and recovery. Needs a C compiler and, on Linux, OpenSSL headers |
| `npm run test:device` | A [Maestro](.maestro) walkthrough on a disposable Android install |

To build a standalone APK, follow the [release guide](docs/releases/README.md#build-a-release-apk).

## Project structure

```text
apps/mobile/
  app/              Expo Router entry
  modules/          Native Android and iOS modules (classifier, backup cipher, meal reminders)
  src/
    bootstrap/      Startup and wiring
    shell/          Navigation between screens
    features/       One folder per capability: capture, diary, goals, saved…
    platform/       Storage, backup, sync, camera and account adapters
    ui/             Shared controls
packages/
  core/             Nutrition, money and planning rules in plain TypeScript
  contracts/        Scan request and response schemas
supabase/           Scan function, database migrations and their tests
eval/               Accuracy benchmarks
```

Features cannot import each other's internals or the platform layer. `npm run lint` checks this. [Architecture](docs/architecture.md) explains why.

## Documentation

| Topic | Read |
| --- | --- |
| How it fits together | [Architecture](docs/architecture.md), [Decision records](docs/decisions) |
| What changed | [Release notes](docs/releases/README.md), [Roadmap](docs/roadmap.md) |
| How to contribute | [Contributing](CONTRIBUTING.md), [Review and release process](docs/delivery.md) |
| How it is measured | [Evaluation guide](eval/README.md), [Pilot criteria](docs/pilot.md) |

## Food data

- [USDA FoodData Central](https://fdc.nal.usda.gov/), SR Legacy 2018, branded foods and the survey foods (FNDDS 2021-2023), CC0.
- 37 Singapore dishes adapted from [Yeo et al., *Foods* (2021)](https://www.mdpi.com/2304-8158/10/7/1659), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names, units and serving sizes were changed for the diary.
- Barcode lookups use [Open Food Facts](https://openfoodfacts.org), under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Nothing from it is bundled with the app.
- Malaysian servings from MyFCD 1997.
- The offline classifier is Google's AIY food model. See its [notice](apps/mobile/modules/plate-vision/NOTICE.md).
