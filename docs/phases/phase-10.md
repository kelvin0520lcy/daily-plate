# Daily Plate 0.10.0 (Build 11)

Phase 10 uses the existing testing gateway. Q01 defers dinner ranking, S04 handles review and source matching, Q02 adds regression cases, and Q03 covers the Android upgrade. No new dependency, permission, billing setting, database migration, API change or additional model call. The shared US$5 ceiling is unchanged.

## Review the changes

1. Set an energy target and daily limit. Home should display **Repeat a favourite** when there are saved meals, even if a paid order fits both limits. Tap one, check the draft, then cancel or confirm. Ranking remains a pure, unused calculation.
2. On a signed-in scan, review the per-item source. An unfamiliar dish can retain GPT values and missing fields. A precise preparation such as boiled quinoa can use the catalogue. Coconut rice and breaded chicken should not silently inherit plain entries. A single saved match is only a candidate under the preparation rules in `source.ts`. Confirm the result yourself. A name is not a verified product identifier.
3. Check a wrapped mini snack. A suspected full-bar estimate can show a size warning. If GPT reports one explicit net mass in its portion description, **Use pack weight** changes the draft only. Compare against the wrapper first. Multiple numbers, volume units and ambiguous text can suppress this shortcut. **Undo portions** restores the starting estimate.
4. For a whole dish listed alongside its ingredients, check for overlap. Separate side dishes can be legitimate. Remove a duplicate only if appropriate. Low-confidence prompts follow the rows, and a possible whole-dish overlap skips regional weight adjustment. Edited or removed entries never write until confirmation.
5. Switch offline and check that the local classifier and previous meals remain available. Online recognition accepts descriptions beyond the local catalogue. Offline coverage is narrower.

## Verification and limits

Run `npm run check` and `npm run test:cipher` from the root. Repeat the Deno checks in [Phase 9](phase-9.md). The synthetic tests cover different rice and chicken preparations, ambiguous personal foods, a mini bar, duplicated oil, a mixed bibimbap plate and a nasi lemak portion. The 40 g mini-sweet and 110 g singular-egg thresholds are review prompts, never substituted weights. Neither they nor the calorie consistency check establish ground truth.

On a disposable emulator with 0.9.0 save a synthetic Toast entry (40 g basis, 160 kcal, 12 g protein, 60 g eaten). Install the new APK with `adb install -r`. Run `.maestro/phase2.yaml`, `.maestro/version.yaml` and `.maestro/phase3.yaml`. On a fresh test install run `.maestro/diary.yaml` then `.maestro/phase6.yaml`. Keep synthetic screenshots outside Git.

## Upgrade and recovery

Export the current diary to a trusted location first. JSON and CSV remain unencrypted and exclude photos. Install over the existing pilot with the matching signature. If installation fails, keep the original app in place. Do not uninstall or clear personal storage. Pause a faulty rollout and ship a corrected higher build with the same key. No backend rollback is needed.

Use separate short-lived branches from reviewed main for each independently mergeable phase. Review the CI checks, then merge through the owner-controlled main branch. The independent Phase 12 design branch makes no runtime change.

## Test log

The ARM64 pilot build completed with the previous signing certificate. The upgrade preserved the 240 kcal / 18 g fixture. After entering S$5.50 and repeating it, Home showed 480 kcal, 36 g protein and S$7 left against S$18, with repeat shortcuts and no dinner ranking. The version, camera, crop, retake and barcode fallback flows passed. On the separate clean-install target an Android System UI stall covered the initial assertion twice. Restarting System UI restored the empty screen. Always isolate fixtures from personal data.

Local checks passed (117 automated cases, SQLCipher recovery and 11 Deno cases overlapping the contract and gateway tests). The run used mocked GPT responses. Live predictions, measured accuracy, a physical handset and native iOS remain separate validation tasks.
