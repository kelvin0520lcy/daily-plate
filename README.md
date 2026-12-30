# Daily Plate

Daily Plate is an offline-first food diary for Android. Take a photo, check the portions and see how the meal fits your nutrition goals and daily budget. You can also type a dish name or log a favourite again without taking another photo.

**Private Android pilot · 0.22.2 (Build 30)** &nbsp; [Run locally](#run-locally) · [Install the test build](docs/releases/build-30.md#install-on-android) · [Architecture](docs/architecture.md)

| Today | Meal review | Weekly progress |
|:---:|:---:|:---:|
| ![Today showing sodium, calorie and protein goals and spending](docs/screenshots/home.png) | ![Chicken rice photo with five ingredients and their weights, calories and protein](docs/screenshots/portions.png) | ![Weekly protein chart and averages for two logged days](docs/screenshots/progress.png) |

*Build 29 on Android with sample meals. [Chicken rice photo](https://commons.wikimedia.org/wiki/File:Hainanese_chicken_rice_in_Singapore_-_20140213.jpg) by RM Bulseco, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped and resized.*

## Using the diary

- **Log a meal.** Tap the camera to take or choose a photo. On Android, **Browse files** also opens an image through the system document picker. A dish name is optional. For manual entry, try searching for `mi rebus` or `mee rebus`. Both find the same regional serving.
- **Check the estimate.** Tap the photo to enlarge it. Each ingredient has a row for grams, calories and protein. Tap a row for more nutrients. **Change dish** replaces a wrong guess without another upload. **Half plate** scales the meal, and **Adjust ingredients & price** lets you change individual amounts. A blank price uses an estimate. Enter zero for a free meal, or choose **Price unknown** to exclude it from spending.
- **Save or repeat.** Select **Keep photo with meal** to reopen the image and ingredient breakdown offline. **Confirm meal** writes the entry. In **Meals**, choose a favourite or recent order to start a new copy.
- **Track the week.** **Home** compares intake and spending with your goals. Set separate SGD and MYR budgets under **Edit goals**. **Progress** shows daily energy and protein. Tap a day to see its meals. Averages use days with any recorded amount for that nutrient. Protein goal checks require complete entries and a target for that day. A dash means data is missing.

Choosing a recipe in **Find a food** adds editable ingredient rows. Check the listed toppings, sauces and broth. For a single fried chicken piece you can choose the cut without weighing the bones. The [portion comparison](eval/README.md#edible-fried-chicken-portions) shows where a generic weight still falls short.

For supported dishes such as laksa, compare the ingredients with a published serving at the same weight. **Use study estimate** replaces the ingredient list. **Return to ingredients** restores your edits. The [Android review](docs/releases/build-30.md#review-findings) shows how much the sodium estimates differ.

If you cancel a manual edit or Android recreates the screen, look for **Resume draft** on Home. Saving a different logged meal as a favourite keeps this edit. A successful restore discards it after a warning. One draft stays in memory for up to 30 minutes in the same session. A new edit replaces it. Closing the process or switching accounts ends recovery.

Use kcal and grams from the same label column. The editor checks implausible calories and conflicting totals even when some nutrients are blank.

**Check the dish before trusting the numbers.** In the [12-photo regional evaluation](docs/releases/build-28.md#new-paired-photographs), four estimates were within 20% of the reference weight. Only one of those four also identified the dish correctly. These results have yet to be validated against independent local meals.

## Privacy and recovery

The local diary needs no account. Each signed-in account has its own encrypted diary. Cloud sync and automatic photo analysis are separate choices.

| Option | What happens |
| --- | --- |
| [Photo analysis](docs/decisions/automatic-analysis.md) | Android can suggest supported dishes offline. With GPT enabled, the cropped photo and optional dish name go through Supabase to OpenAI. Approved accounts can check [scan limits](docs/decisions/account-scan-limits.md) in Settings. |
| [Cloud sync](docs/phases/phase-14-sync.md) | Use the same account and sync passphrase on each device. Review conflicting changes before choosing which to keep. Deletions also sync. |
| [Backup and restore](docs/phases/phase-12.md) | In **Settings → Backup & restore**, create an encrypted `.plate` file including retained photos. Keep its password separately. Turn sync off before restoring. Confirming a restore replaces the local diary. |

Keep a separate backup before upgrading or changing phones. JSON and CSV exports under **More data options** are unencrypted and exclude photos.

## Run locally

Use Node.js 24.24.0 and npm. Android development requires JDK 17 and the Android SDK. For iOS development, use macOS, Xcode and CocoaPods. The app requires a native Expo build because Expo Go lacks SQLCipher.

From the repository root, start an Android emulator or connect a development phone, then run the following commands.

```sh
nvm install
npm ci
npm run android
```

For iOS, use `npm run ios` in place of the last command. Start later Metro sessions with `npm start`. Rebuild after changing native dependencies or Expo config plugins. No backend credentials are needed for the offline diary. Keep provider keys on the [server](docs/decisions/testing-backend.md).

## Testing

Run `npm audit` and `npm audit --omit=dev` after a clean `npm ci`. The [dependency decision](docs/decisions/build-31-dependencies.md) explains the Expo tooling and SVG overrides and how to recheck them.

| Command | Coverage |
| --- | --- |
| `npm run check` | Formatting, lint, module boundaries, types, contracts, calculations, database, UI, gateway and offline evaluation |
| `npm run test:cipher` | Database encryption and recovery. Requires a C compiler on macOS or Linux and OpenSSL development headers on Linux |
| `npm run test:device` | One Maestro diary walkthrough on a fresh, disposable Android installation. It creates, edits and deletes test meals |

See the [Build 30 test report](docs/releases/build-30.md) for the standalone APK build, Android walkthroughs and open checks. The [evaluation guide](eval/README.md) covers food identification and portion measurements. CI uses synthetic data and makes no live model calls.

## Contributing

Read the [contributor guide](CONTRIBUTING.md) and [architecture](docs/architecture.md) before changing the app. Start with a regression test, run `npm run check` and exercise the affected device flows. Keep personal diaries, credentials, signing keys and test builds out of Git.

| Directory | Responsibility |
| --- | --- |
| [apps/mobile/src](apps/mobile/src) | Screens, native adapters, encrypted storage and startup |
| [packages/core](packages/core) | Shared calculations and diary rules |
| [packages/contracts](packages/contracts) | Data exchanged between the app and the scan service |
| [supabase](supabase) | Database migrations, access controls and scan functions |

[Roadmap](docs/roadmap.md) · [Build history](docs/releases/README.md) · [Delivery and recovery](docs/delivery.md) · [Pilot criteria](docs/pilot.md)

## Food references

The diary includes 37 Singapore dish references adapted from [Yeo et al., *Foods* (2021)](https://www.mdpi.com/2304-8158/10/7/1659), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names, units and serving sizes were adapted for the diary. Malaysian references include pisang goreng, bihun goreng and chicken satay. A published serving describes one preparation. Adjust the amount to match your meal.
