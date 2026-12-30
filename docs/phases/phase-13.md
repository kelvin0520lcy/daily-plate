# Phase 13 · Account isolation verification

S03 and Q03 · Daily Plate 0.13.0, Android build 14. See the [ownership decision](../decisions/account-isolation.md) for the data boundary and rollback. The APK uses existing Supabase Auth. The updated server-side session check needs a separate migration and scan function deployment.

## Reproduce locally

- Run `npm run check`. The ownership screen test uses synthetic Auth responses, in-memory SQLite, simulated device storage and a cipher stub. It saves a meal in A, signs out, opens B, returns to A, then resets A. It checks three separate keys, six closed connections and three network requests, all for authentication.
- The file-backed test restores a photographed diary, closes it, uses the same meal and operation IDs for two other owners, and verifies the original snapshot after reopening. Run `npm run test:cipher` separately against Expo SQLCipher and `sh tools/test-portable.sh` for the portable format.
- Run the Deno checks in the offline workflow. Its scan-races job uses a fresh disposable PostgreSQL cluster. Never point this fixture at a shared database. Two authenticated connections exercise all ordered migrations, separate session claims, logout of one session, a mismatched claim, private grants and concurrent quota enforcement. The Auth schema is simulated.
- Use isolated offline ARM64 emulators. On A, install build 13, add just one 60 g serving of Toast with 160 kcal and 12 g protein per 40 g. Upgrade in place. Check 240 kcal and 18 g protein, then run the version, account, phase2, phase3 and portions Maestro flows. On empty B, run diary then phase6. Use unique emulator IDs. Never clear a personal installation for these tests.

## Test recovery and release gates

An inherited test image contained a previous day's synthetic entries and a saved favourite. This changed weekly totals and moved the meal count out of view. Start with disposable empty app storage before seeding. The account background test originally held its login mock open indefinitely. It now simulates backgrounding during the request and checks the abort signal.

Before rollout, check a confirmed and a revoked test account against the deployed identity function. Verify the scan allowlist still applies and inspect security advisors. Repeat the account switch on physical devices, check offline cold starts, sign out before lending a device and verify recovery from a separate encrypted export. Do not uninstall to troubleshoot missing data. No live account or model was required for local checks. Cloud diary synchronization, remote erasure and legal qualification remain open.
