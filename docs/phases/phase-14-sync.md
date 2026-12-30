# Phase 14 · Encrypted account sync · Build 16

This supersedes the pending sync section of the [build 15 handoff](phase-14.md). See the [ownership decision](../decisions/cloud-sync.md). Only an explicitly enabled account syncs. Use **Find missing meals** to review older device entries separately. No new OS permission or model charge. The previously transitive base64-js 1.5.1 package is now a direct dependency for binary transport.

## Protocol and recovery

The verified account refresh credential can refresh sync access without enabling GPT. A user who signs in with GPT off still has a device-only Auth credential. SecureStore holds the opt-in passphrase with the active profile. Signing out removes the profile. Signing out and signing in again requires re-enabling sync. Sign-out leaves the encrypted local database and its checkpoint. An account reset removes its local database and key. It cannot remove exports or remotely wipe another phone.

SQLite schema 6 stores the last observed remote snapshot and an unacknowledged proposal inside SQLCipher. Neither is included in exports. Compare the common state, current phone and validated remote image by meal ID including its thumbnail, saved order ID including all versions, or goal day. Merge operation receipts, retain encrypted deletion markers, and recheck local generation before committing. Reject stale conflict decisions. Local replacement and checkpoint writes share one transaction. Only advance the acknowledged version after the server confirms it. An interrupted exchange can retry when Home reopens. Manual restore clears the old checkpoint. No supported downgrade. Keep the existing installation and ship a compatible forward fix if needed.

The app sends a revision check on Home. An unchanged server version omits the payload. Uploads and changed downloads are whole snapshots, with base64 overhead. Large diaries may exceed mobile memory, network, database or plan limits. Keep backups before bulk changes. A phone that stays offline retains its copy after deletion. The conflict choice applies to all displayed conflicts together. Only the current server ciphertext is available. Forgetting the passphrase requires a retained local diary or independent export.

## Verification

Run `npm run check`, `npm run test:cipher`, `sh tools/test-portable.sh`, the Deno scan checks and the isolated PostgreSQL race fixture. Synthetic scenarios include independent edits, competing revisions, edit/delete conflicts, stale decisions, interrupted uploads, restore rollback, cross-account substitution and erasure followed by re-enrollment. A lost-response regression exposed a JSON field ordering difference. Normalizing through the portable schema before comparing proposals fixed it. The screen integration test uses simulated Auth and cloud responses. Never use a personal diary for deletion tests.

Testing runs on the existing free Singapore project. Applied active_identity then encrypted_sync. Grants, private schema denial, RLS and anonymous HTTP rejection were checked. Supabase reports no client policies on the private tables, intentionally. Its Auth advisor also flags disabled leaked-password protection. Review that control, quotas and retention before any wider rollout. Do not change the paid plan automatically. The scan function and production are unchanged.
