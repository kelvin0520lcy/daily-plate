# Nutrition and food spending tracker

**Daily Plate · Photo-first Android pilot · Offline diary for a private NUS pilot**

Photograph a meal, check its estimated portion and nutrition, then confirm. Home tracks intake and spending and lets you repeat your own favourites. Dinner recommendations are deferred.

Use **Enter manually** for manual portions or search the offline catalogue. Select **Meals** to create a favourite, save a private label or scale a recipe by cooked yield. Tap a usual order and confirm to log it. Editing a portion in your diary leaves the original saved version intact.

**Edit goals** sets dated nutrition goals, pinned nutrients and independent SGD and MYR limits. **Progress** summarises logged days and missing values. **Settings → Backup & restore** creates encrypted .plate backups with retained photos. Legacy JSON backups and CSV summaries are unencrypted and exclude photos. A confirmed restore replaces local data. Reset also destroys the device key.

Tap the **centre camera** to photograph a meal or choose an existing image. Android can suggest a dish offline. Choose **Sign in for GPT analysis** once. That crop and future meal photos are sent automatically while signed in. Android falls back to on-device suggestions if offline or over quota. Check the [dish name, serving and ingredient estimates](docs/phase-6.md). Adjust the serving or individual amounts and confirm. The pilot allows up to 30 attempts per Singapore day, subject to the shared US$5 monthly cap. Use **Settings → Turn off GPT analysis** for offline-only use. **Enter manually → Packaged food** keeps barcode and label tools available. See the [photo pilot decision and testing guide](docs/decisions/automatic-analysis.md) for configuration, privacy and known limits.

See the [Phase 2 review](docs/phase-2.md) for test evidence, schema changes and limitations. The app works without an account, paid service or network connection.

## Android 0.19.0 · Build 25

Read the [installation steps, measured photo results and recovery guide](docs/build-25.md). This is a testing build. The corrected service still misidentified a weighed chicken porridge photo. Check the dish before confirming.

**Adjust ingredients & price** opens the scale, recipe comparison, ingredient editor and payment options. If a scan identifies the wrong food, use **Change dish** inside that panel to choose a saved meal or local recipe. This clears the previous ingredient estimates and pins, keeps the price and photo choice, and requires confirmation without a new upload. Serving shortcuts, warnings and confirmation stay on the review screen. **Settings → Backup & restore → More data options** contains plain exports, JSON restore and device reset. Encrypted backups stay visible. **About Daily Plate** lists sources. Meal details open with the saved photo. Empty weeks omit empty nutrient tables.

The testing scan function is at revision 9 and requires JWT verification. Revision 8 omitted the text describing coordinate units. Its replacement checks the outgoing instruction text as well as the schema and rejects non-string instructions at type check. Production is unchanged. No new libraries, permissions, account changes or migrations.

## Overlapping foods · S04 and Q02

The new client requests a short visible line inside each identified ingredient. The scan function chooses separate targets along those lines. Fully hidden items can retain a label without a pointer. This uses the same single request, token ceiling, and daily and monthly limits. The extra geometry stays inside the function. Older servers return the existing point estimates. No new device permission, dependency or database change.

## Android 0.18.0 · Build 24

The Android recipe test scrolls to the weight and nutrition totals separately so both are verified on smaller displays.

Create an encrypted backup and upgrade all syncing devices before saving labelled photos. With **Keep photo with meal** enabled, confirm a scan and tap the logged meal to reopen its labelled photo offline. Tap an ingredient for details. No extra GPT scan is used. The encrypted diary stores positions alongside the thumbnail and renders the labels at viewing time. See [storage and compatibility](docs/decisions/labelled-photos.md).

## Ingredient regions · S04 and Q02

The phone independently segments matching colour regions in the thumbnail for supported ingredients. It checks the suggested position against a connected area, rejecting isolated pixels and holes. Similar colours can still be confused. Unsupported foods rely on the model and absent positions remain unmarked. These masks do not measure depth or weight. No new service, permission, dependency or scan charge. See the [weighed portion comparison](docs/phase-16.md).

## Android 0.17.4 · Build 23

Use an original meal photo for the clearest result. Gallery import looks for the meal square in tall Daily Plate screenshots, allowing for JPEG noise around the edges. Existing labels baked into a screenshot cannot be removed. Sandwich pins are checked against the visible layers before display, with finer sampling for thin fillings. An ingredient can have an estimate without a reliable position. See the [marker checks](docs/decisions/photo-marker-checks.md).

Back up before updating from build 22. If GPT explicitly counts two sandwiches, select **1 sandwich** to scale the ingredient amounts and nutrition by half. Check the size of both portions first. Only **Confirm meal** saves the meal. Tap a label to inspect it. Moving a marker temporarily clears the labels so you can see the food. Settings lets you turn off GPT without leaving your account diary. When the phone recognises a dish without a matching offline recipe, choose another dish or enter the ingredients manually.

## Android 0.17.3 · Build 22

Back up before updating from build 21. **Photograph meal** shows every ingredient with grams, calories and protein. Tap a label for the full name and available sodium. Other labels stay visible. A question mark flags uncertain recognition. For a misplaced dot, tap **Move marker**, then tap the ingredient. Tap **Done** to return to the plate. Foods with no usable coordinates still have a label without a pointer. Choose **Place marker** or leave them unmarked. Marker edits are local to this review and never change amounts or trigger a scan. **Keep photo with meal** includes the thumbnail in the diary, encrypted backups and enabled encrypted sync. Turn it off before confirming to omit it. See the [Phase 17 guide](docs/phase-17.md) for server compatibility, accuracy limits and recovery.

## Android 0.16.0 · Build 18

Make an encrypted backup before installing over build 17. Home uses the plate rim to show progress toward your own daily goals. The outer gold ring tracks energy and the inner teal ring tracks protein. Missing targets and incomplete values stay unfilled. Tap **More nutrients** for details or **Enter manually** beside Logged meals. On Meals, tap an order to repeat it. Progress switches between energy and protein with a per-logged-day average. See the [Phase 16 test guide](docs/phase-16.md).

## Android 0.15.0 · Build 17

Install over build 16 after creating an encrypted backup. Home groups your daily totals, shows progress only for complete readings and highlights the selected tab. The portion picker illustrates fractions, including ¾. Use **Back to diary** after syncing. See [Phase 15 verification and limitations](docs/phase-15.md). No new schema, permissions, paid services or dependencies.

## Android 0.14.1 · Build 16

Back up each diary before installing over build 15. Schema 6 prevents downgrades. Use **Settings → Sign in** with the same confirmed account on each phone. If an older session cannot refresh, sign out once and sign back in. GPT can stay off.

1. On the first phone, choose **Settings → Cloud sync**. Set a separate passphrase of at least 12 characters and save it in your password manager. **Enable encrypted sync** merges this account's existing diary, including retained photos, with the cloud. Keep Home open until the initial sync completes.
2. Repeat on the other phone with the same passphrase. Check **Settings → Cloud sync → Sync now** to see the result. While online, Home checks after opening, on foreground return and every 45 seconds. Closing the app or leaving Home delays automatic exchange. Keep encrypted backups independently.
3. Independent edits merge automatically. If an entry was changed differently on two phones, open **Review cloud sync → Sync now** and choose which version wins for the listed conflicts. Unrelated changes are preserved. Deletions propagate to other synced diaries.
4. **Turn off on this phone** stops updates and forgets the local passphrase. Sign-out also stops sync. Turn it off before restoring a backup. **Delete cloud copy** requires typing DELETE. It leaves local diaries intact and stops stale devices on their next successful check. Re-enabling can republish local data.

[Verification and known limits](docs/phase-14-sync.md) · [Security and deployment](docs/decisions/cloud-sync.md)

## Android 0.14.0 · Build 15 (historical)

Use **Settings → Sign in** to open an account diary. Choose **Sign up** with a username, email and password, confirm your email, then sign in. The username is a display name and may be shared by other users. The verified account ID selects the diary. Creating an account does not grant paid scan access. **Turn off GPT analysis** stops automatic scans without closing the diary.

**Missing meals after sign-in?** Install over build 14 on the same phone without uninstalling. Sign in with the original email. Choose **Find missing meals** in Settings or on an empty Today screen. Review the dates, counts and account, then choose **Copy missing meals** only if all these shared meals are yours. Home opens the most recent copied day. The original shared diary stays on this phone and is accessible after sign-out.

This [local recovery step](docs/phase-14.md) keeps existing account edits. It does not transfer goals or saved orders. If you used another phone, use an encrypted backup. Restoring a file replaces the selected diary, so export its current data first. Build 16 adds optional account sync.

## Android 0.13.0 · Build 14

Install over build 13. Back up first. The shared device diary still opens offline and remains accessible to anyone using the unlocked app. Signing into GPT in the camera only enables scans.

1. Open **Settings → Account & privacy** with a confirmed pilot email and password. Choose whether to enable automatic GPT photo analysis. It defaults to off.
2. Choose **Open account diary**. The first visit starts an empty, separately encrypted diary on this phone. Your original entries stay in the device diary. Check the account hint on Home before logging. This build predates synchronization.
3. Use **Settings → Account & privacy → Sign out on this device** before sharing your phone. This returns to the shared device diary. Sign in with the same account to reopen its diary. Turning off GPT alone leaves the account open.
4. Make a separate encrypted backup of each diary. Restoring replaces only the open diary. Reset erases only that diary and its key. Signing in on a new phone cannot recover local data.

## Android 0.12.0 · Build 13

1. Open **Settings → Backup & restore → Create encrypted backup**. Enter and repeat a unique passphrase of at least 12 characters. Store it separately in your password manager. Losing it makes the file unrecoverable.
2. Select a trusted folder and wait for verification. Keep a separate copy outside the phone to protect against device loss. This is a manual backup. Signing in cannot recover your diary.
3. Choose **Restore encrypted backup** and select the .plate file. Enter the passphrase, check dates and counts. **Keep current diary** cancels. **Replace diary** replaces all existing meals, saved versions, photos and goals. Export first if you need to keep changes.
4. The limit is 16 MB including up to 5 MB of records. Stored images are the small meal thumbnails already kept by Daily Plate. Original full-resolution photos, session credentials and database keys are excluded. Older JSON backups remain readable and replacing from JSON removes current photos.

See the [Android recovery test](docs/phase-12.md). Install over build 12 without uninstalling. Keep the old installation if Android rejects an upgrade. Use the same signing key with a higher build number for fixes.

Rebuild the native app after adding the local PlateBackup module. Run `sh tools/test-portable.sh` with JDK 17 to test authenticated backups. On macOS this also checks interoperability with Swift. See the [format and recovery decision](docs/decisions/encrypted-backups.md).

The portable snapshot includes saved thumbnails, captions, meal history, order versions, goals and operation receipts. Restore verifies a separate in-memory database before confirmation and checks that the diary has not changed. The existing plaintext JSON format stays compatible and excludes photos.

## Android 0.11.0 · Build 12

When GPT describes one clear cup measure for a compatible ingredient, the app can estimate its weight using a USDA reference. Tap **Use original photo estimate** to revert without another scan.

In a photographed label draft, choose **Count pieces** and enter how many equal pieces the printed gram column covers and how many you ate. Check the scaled calories and protein before using the suggestion.

Use **Portion guide** beside a supported ingredient to choose cups or large eggs without typing a weight. Changing one amount keeps other ingredients intact. A corrected pack weight becomes the basis for half and double servings. **Undo portions** restores the starting draft. See the [Phase 11 guide](docs/phase-11.md).

[Six measured development examples](docs/phase-11.md#measured-development-replay) exposed large errors on small bowls and mixed meals. Run `node --import tsx eval/weighed.mjs PATH_TO_PRIVATE_CASES` to compare food weights and nutrients locally. Use the [input guide](eval/README.md) and keep private cases out of Git.

To verify serving changes on a disposable emulator with the offline test build, run `maestro --device DEVICE_ID test .maestro/portions.yaml`. The flow cancels after checking half a cup, half a plate and undo. See the [upgrade checklist](docs/phase-11.md#android-upgrade).

## Android 0.10.0 · Build 11

The [Phase 10 guide](docs/phase-10.md) covers mixed plates, preparation matching and checking a package weight. A GPT estimate can cover foods outside the catalogue. Recognition offline is more limited. Review the ingredients before confirming. Backups remain local plaintext exports without photos.

## Android 0.9.0 · Build 10

The [review guide](docs/phase-9.md) covers saved photo search, estimates, decimal entry, reset recovery and update testing. The launcher and header share one [editable logo](tools/brand.mjs). Run a full `npm ci` at the root to generate the icon assets. When install scripts are disabled or the logo changes, run `npm run postinstall` explicitly before checking or building. Regenerate native assets with Expo prebuild after an icon change.

## Android 0.8.0 · Build 9

Open **More nutrients** on Home to compare logged totals with adult guidance or your own goals. The camera uses Singapore portion references for selected dishes. **Keep photo on device** stores a small image when you confirm. Open **Meals** and tap the photo to repeat without scanning. Photos stay in the encrypted diary, outside JSON and CSV. Restore removes them. Back up before upgrading to schema 5 and avoid downgrading. See the [Android review guide](docs/phase-8.md) for sources, limits and acceptance checks.

## Android 0.7.0 · Build 8

Check the installed version in **Settings**. Back up before upgrading. The local schema advances to 3, so keep the newer app after upgrading. **Weigh meal** lets you adjust the total edible grams and compare selected Singapore dishes with published samples. A blank price creates an estimate. Enter 0 for free meals. See the [Android testing guide and measured comparisons](docs/phase-7.md) for the label warnings, sources and limitations.

## Run locally

Use Node 24.24.0 (see `.nvmrc`), npm and a native Expo build. Android needs a JDK 17 and Android SDK. iOS needs macOS, Xcode and CocoaPods. Expo Go lacks SQLCipher and will show a locked screen.

```sh
nvm install
npm ci
npm run check
npm run test:cipher
npm run android
# Alternatively, on a configured Mac
npm run ios
```

Run commands at the workspace root. The first native run generates the platform project. Rebuild after changing native dependencies or config plugins. Use `npm start` for later Metro sessions with an installed development build. A development build can require Metro at startup. For a standalone Android test build with bundled JS, use the following from a clean checkout after installing dependencies.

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

## Where code lives

- [Route](apps/mobile/app/index.tsx) → [startup](apps/mobile/src/bootstrap/Startup.tsx) → [diary feature](apps/mobile/src/features/diary/DiaryScreen.tsx)
- [Shared calculations](packages/core/src/index.ts) and [SQLite persistence](apps/mobile/src/platform/database.ts) have independent tests. UI components consume the diary interface.
- [Synthetic evaluation](eval/README.md) and [contributor guide](AGENTS.md) explain how to extend and verify the project.

## Start here

| Review question | Where to look |
| --- | --- |
| What will I see first? | [Delivery sequence and first acceptance walkthrough](docs/roadmap.md) |
| Where does a feature belong? | [Module boundaries, data model and worked extension](docs/architecture.md) |
| How will changes reach testing and production? | [Engineering standards, review and recovery](docs/delivery.md) |
| When can we trust a scan or expand the pilot? | [Evaluation and go/no-go criteria](docs/pilot.md) |

## Recommended approach

Build one **offline-first Expo app**, organised by feature, and one small optional service for scanning. Keep nutrition and spending rules in pure TypeScript. Only a confirmed action on the phone can change the diary. A saved breakfast, a typed snack and an edited photo all enter through the same save operation.

The first checkpoint is a meal that survives a restart in airplane mode, can be edited without duplication, and clearly shows missing nutrition data. Deliver the full offline experience and prove recovery before enabling paid scans. If scans fall short, the diary and saved meals still ship privately.

## Working agreement

**Codex** owns the engineering backlog, implementation, SQL, automated checks, documentation, build and release scripts, diagnosis, fixes and a review packet for each change. Codex selects the next unblocked item in the agreed sequence and flags consequential trade-offs.

**Kelvin** reviews the evidence and controls pushes to testing and production. Pushing to testing never promotes to production. No recurring manual setup, coding or test scripting is assigned to Kelvin. Device signing, account access, authorising spend and consent remain owner-controlled where required.

**Evidence that requires real people** stays separate from engineering work. A 14-day habit trial, real portion weights and physical-device timings require a consenting participant or supplied evidence. Codex prepares the collection tools and analysis. Missing evidence stays marked unverified.

## Assumptions to review

- Start with an English interface and English, Malay and Chinese food search. Target iOS and Android. Use the first available native target for early feedback and qualify each distributed platform separately.
- Start with a private installation. Production means a private release to the intended pilot device. Student invitations and store publication are separate decisions.
- Use the proposal's ten active weeks and up to two buffer weeks for sequencing. Re-estimate after week two. The proposal's 5–7 weekly owner hours include hands-on work and are not a commitment under this review-only workflow.
- Defer sync, social features, maps, wearables, coaching and automatic leftover detection. Revisit sync only with explicit ownership, conflict, deletion and recovery rules.

## Testing backend

The [Supabase testing environment and smoke checks](docs/decisions/testing-backend.md) are independent of mobile startup. Run `npm run test:gateway` for local PostgreSQL and handler tests.

## Phase 13 · Account isolation

The scan gateway checks the signed-in user against a live matching Supabase session before reserving a scan. Apply the active identity migration before deploying the updated gateway. A missing identity blocks processing. Run `npm run test:gateway` for synthetic account checks.

Account diaries use a verified Supabase user ID for separate SQLCipher files and key slots. The device diary retains its original file and key. Account sign-in and photo analysis have separate consent. Account-scoped refresh tokens cannot be reused after switching profiles. See the [ownership decision](docs/decisions/account-isolation.md).

See [Phase 13 verification and recovery](docs/phase-13.md) for two-account UI, file isolation and PostgreSQL tests. The scan-races CI job checks independent revocation using two concurrent connections. Its test cluster must be disposable.

## Phase 14 · Encrypted cloud exchange

The ordered encrypted_sync migration adds one private table with row-level security and an authenticated RPC. It stores the latest encrypted account snapshot, its revision and an erasure counter. No direct client table access. The PostgreSQL race fixture covers simultaneous writers, revoked access, isolation and stale devices after deletion. Deploy only after reviewing the [sync decision](docs/decisions/cloud-sync.md). No automatic promotion from GitHub.

Schema 6 adds a local SQLCipher sync checkpoint, excluded from backups. Sync compares each meal and photo, saved order history and dated goal against the previous shared version. Independent changes merge automatically. Conflicting edits and edit-versus-delete cases wait for a choice. Keep an encrypted backup before upgrading. Older binaries reject the new local schema.

The free daily-plate-testing project now has active_identity (20261227083714) and encrypted_sync (20261227083724). These filenames mirror the first hosted application timestamps. SQL contents are unchanged. The public RPC requires authentication. Table access and private schema usage remain denied to client roles. No production deployment or scan function change.

## Phase 15 · Sign-up protection

New accounts in this client require 15 or more characters and screen out simple patterns and account-derived passwords on the phone. Use a password manager. Existing logins and encrypted backup credentials are unchanged. This local check can be bypassed by other clients. Supabase [leaked-password screening](https://supabase.com/docs/guides/auth/password-security) requires Pro and remains off on the free testing plan. No external password lookup, schema change or new permission.

### Personal portions

When a GPT plate matches one saved order by dish and ingredients, **Use saved portions** can reuse those weights. Check the serving first. It keeps the current nutrient data and changes only the draft. Tap the illustrated plates to select how much you ate, including three quarters. **Undo portions** restores the original draft. Confirm to log. Multiple matches, uncertain ingredients and large differences skip the suggestion. No extra uploads or inference.

### Singapore recipe comparison and verification

For a supported dish such as chicken rice, laksa, char kway teow or nasi lemak, choose **Compare Singapore recipe** after selecting your fraction. The app scales published calories, protein and sodium to the current grams without asking for a weight. **Use study estimate** replaces the ingredient breakdown in the draft. **Undo portions** restores it. See the [two-emulator results and measured errors](docs/phase-15.md#test-record) before relying on estimates.

## Phase 16 · Local portions

Photo review now checks explicit oil and soy sauce spoon counts against household weights. Tap a supported oil or soy sauce ingredient to adjust what you ate. The [32 measured servings](docs/phase-16.md) informed new references for char kway teow and fried carrot cake. Run `npm run eval:portions` to reproduce the comparisons.

**Review a photo** by tapping an ingredient to open its controls. The list shows calories and the sodium contribution of sauces when known. Oil and plain soy sauce have spoon shortcuts. Other sauces retain their own nutrition data and can be halved or removed. Nothing is logged until confirmation.

The [Android seasoning check](.maestro/seasoning.yaml) opens each ingredient editor, verifies a teaspoon of cooking oil and half a teaspoon of soy sauce, then checks whole-meal sodium and undo. It uses a synthetic offline plate and does not require a live scan.

## Phase 17 · Photo analysis

The scan gateway accepts an optional 80-character dish hint and returns approximate ingredient centres to clients requesting pins separately from level 2 nutrient details. Older clients retain their response format. Photos and optional names share one model request with the existing limits. No new permission or database change. Do not include personal details in food names. Deploy the gateway before enabling named scans. See [Phase 17](docs/phase-17.md).

Leave the camera field blank for automatic detection or type the dish before taking or choosing the photo. The plate view adapts to the available width and text size. Model positions are approximate. Crowded labels can extend below the photo on small screens. Offline, an exact local recipe or order name works without sending a photo. Review the sodium breakdown and check any whole sandwich listed alongside its fillings.

**Use usual portions** offers weights from similar confirmed photo meals, including corrections. It uses this diary’s recent distinct photos only. Choose it for a repeat serving, then adjust or undo before confirming. Nothing is trained remotely. Reproduce the cross-stall stress test with `npm run eval:portions`.

The sync regression suite includes intermittent disconnects and delayed writes across two synthetic diaries. Run `npm run test:db` to replay interrupted uploads and deletion retries without a hosted account.

Run `node --import tsx eval/network.mjs` with loopback networking enabled to send a synthetic 2 MiB payload through the app’s HTTP adapter. This test drops a socket mid-upload, truncates a download and checks that a delayed retry returns the complete payload.
