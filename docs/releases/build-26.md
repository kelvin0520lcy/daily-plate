# Daily Plate 0.20.0 · Android pilot · Build 26

**Release decision** — Keep assisted scans in the private test group. Manual entry and saved meals remain the fallback. The current evidence does not support advertising automatic food identification, portion weights or nutrient values as verified. No production rollout.

## Install and review

1. Make an encrypted backup and store it off the phone. Keep the passphrase separately. Install the ARM64 test APK over Build 25 without uninstalling. Check **Settings** for 0.20.0 · Build 26 and reopen a saved meal offline. If the package or signature is rejected, preserve the installation and verify the file.
2. With automatic GPT analysis already enabled, choose **Settings → Check scan limit**. The check sends no photo and reserves no attempt. It can refresh a previously exhausted daily limit after an operator changes it. A monthly budget block or suspended service can still prevent scans.
3. Review a noodle soup with a separate broth ingredient. For 140 g noodles plus 300 g broth, choosing **Half** gives 290 g. Choosing **None** gives 140 g and removes the broth label from the confirmed meal. Choosing **Half** twice still gives 290 g. Removing the noodles then leaves 150 g. **Undo portions** resets edits. Only confirmation saves the meal.
4. Compare an ingredient with the photo before relying on its pin. Compact lime regions can now be distinguished from a flat green border. Tap a label to inspect it. Correct the position, hide a bad pin or change the dish if needed. A label without a position is still usable.

## S03 · Quota and recovery

The [account limits decision](../decisions/account-scan-limits.md) covers the private membership column, transactional reservation and live-session-only read. Testing has one approved account at 60 per Singapore day. New approved accounts default to 30. Unapproved accounts cannot scan. The US$5 monthly ceiling and campaign controls are unchanged. There is no new library, Android permission or local diary migration. The testing Edge Function stays at revision 9.

Authenticated usage went from 0/60 to 5/60 across the five approved public checks. The ledger settled all five at US$0.019623 combined. This is gateway accounting, pending independent provider reconciliation. To revert the allowance, restore 30 on the verified membership. Do not edit historical attempts. Disable scans for a privacy, billing or service incident. Keep offline entry available. Prefer a forward app fix over a downgrade.

## S04 and Q02 · Photo evidence

This completes the [six-photo development comparison](build-25.md#weighed-regional-photo-checks) using published cooked portions from the Indonesian Ministry of Health’s [Buku Foto Makanan](https://eprints.poltekkesadisutjipto.ac.id/id/eprint/1911/). The earlier revision 9 porridge result was retained. The other five were run once each, with caption-free crops and no hints. Raw and initial editable weights were identical for these cases.

| PDF page | Reference dish | Reference g | Estimated g | Error g | Identification summary |
| --- | --- | ---: | ---: | ---: | --- |
| 239 | Bubur ayam | 300 | 203 | −97 | Cereal with milk or yogurt |
| 241 | Ketupat tahu | 400 | 345 | −55 | Gado-gado with rice cake |
| 242 | Kuetiaw goreng | 275 | 300 | +25 | Stir-fried noodles |
| 244 | Mie bakso | 400 | 515 | +115 | Mixed noodle soup |
| 245 | Mie goreng | 300 | 360 | +60 | Stir-fried noodles |
| 252 | Soto mie | 250 | 610 | +360 | Seafood noodle soup |

Mean absolute error was **118.7 g**, versus 45.8 g in the earlier revision 8 run. Average signed error was +68 g. A single run per photo cannot isolate why the results changed. The model returned coordinates for 25 of 26 items. That measures availability only. Positions still miss some ingredients. The references do not establish individual ingredient weights or nutrient accuracy. The broth control adjusts what was consumed after a scan. No manual edits were counted as predictions.

## Q03 · Verification

- App commit `3411348`. Package `com.kelvinlee10.dailyplate.dev`, development certificate matched Build 25, Android backup disabled. Verified the bundled test configuration and checked that private replay fixtures were absent. APK SHA-256 `1c262709f95bb517f9d2611846a740be2b8cda9edf4c659359346c2d76a9dc1b`.
- `npm run check` passed 212 tests plus formatting, module boundaries, type checks, contract checks and offline evaluation. The separate frozen Deno run passed 17 checks. Native cipher and portable backup interoperability, disposable PostgreSQL concurrency and interrupted network replay passed.
- Android checks used two disposable ARM64 emulators with airplane mode enabled. On cold boot Android System UI blocked both initial flows. After dismissing the emulator dialogs, all 11 Maestro flows passed on the first Build 26 package. The rebuild fixes a broth removal edge case. The affected camera and portion paths are covered by focused reruns. Upgrade preserved the 240 kcal, 18 g synthetic meal. The mixed soup regression uses a synthetic component test so no live model response is required.
- No fresh physical phone, iOS device, end-to-end multi-account hosted sync or destructive hosted account deletion test this round. Recheck release signing, recovery, consent, retention expiry, service shutdown and [password protection](../phases/phase-15.md) before expanding access.

## P01 and P02 · Evidence still required

Freeze a candidate and collect independent measured references for the held-out 60 meals and manual baseline. Keep the six development photographs out of the held-out set. No nutrition-label qualification or 14-day human trial is claimed. Use the [local report](../../eval/README.md#fourteen-day-review) for a consenting participant, inspect incidents and missed days, reconcile gateway and provider costs and record a release decision against the [pilot criteria](../pilot.md).
