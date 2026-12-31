# Phase 14: Encrypted synchronization (D05, S03 and Q03)

Opt in per account and installation. The shared device diary stays local. Explain before consent that existing account meals, retained photos, saved versions, prices, goals and operation receipts will go to the testing project in Singapore. Each device uses the same separate sync passphrase. The server sees the user ID, ciphertext size, traffic timing, revision and erase counter. Never send the passphrase, local database key, originals, drafts or scan tokens inside the payload.

Use the existing native authenticated backup codec with account and version binding inside the encrypted message. One snapshot keeps photos and records atomic at the cost of bandwidth on edits. Keep a single latest ciphertext, with no server history for recovery. Independent encrypted backups remain necessary. The existing 16 MB codec and 5 MB record limits apply with additional envelope overhead. Measure storage, egress and API request limits before expanding the pilot. No new vendor, runtime permission or paid model. Supabase storage and egress count against plan limits.

Authenticate each RPC against the current session. No client-supplied owner ID. Accept writes only at the expected revision. Delete replaces ciphertext with a null marker and advances both counters. A device observing a different erase counter must stop automatic uploads even if another phone has since started a new copy. Erasing the cloud copy preserves local diaries and independent exports. It does not remotely wipe devices or delete the Auth account. Provider disaster recovery copies can outlive application deletion. Account removal cascades the current row.

## Photo bundles (Build 37)

One message stopped working at 16 MB, and every edit sent all photos again. Above 4 MB the records stay in the current row and photos move to immutable encrypted bundles of about 2 MB in `diary_parts`. The records name each photo by SHA-256 and list the bundles, so a bundle can't be altered or swapped unnoticed. An edit sends the records. A new photo sends one bundle. A bundle that holds a deleted photo is replaced.

- `plate_commit` accepts records only when the server holds every listed bundle, and deletes the others in the same transaction. Bundle uploads need the current revision, so none can land after an erase.
- Uploads and downloads continue after an interruption. A received photo waits in `photo_inbox` until one transaction updates the diary.
- Each account can store 200 MB of bundles, about 12,000 photo meals. The records limit of about 10,000 meals comes first.
- Below 4 MB nothing changes, so Build 36 still syncs with Build 37. Above it, Build 36 reports that it can't unlock the cloud copy and changes nothing. Update every phone.

Apply `sync_parts` before a diary passes 4 MB. Until then sync works without it. Afterwards the app reports that sync is unavailable and keeps the diary on the phone.

## Release and incidents

Before release review processor terms, retention and restore windows, access requests, deletion, region and incident handling. Deploy migrations in order, check grants and advisors, verify two test users and revoked sessions, then release the mobile build. If service is unavailable keep working offline. Disable writes by revoking authenticated execute on the public RPCs during an incident. Preserve encrypted files, data and counters during rollback. This is not regulatory certification.
