# Phase 12 · Portable recovery before sync

Proposed design for D05 and Q03. No implementation, dependency, permissions, billing, network path or migration in this decision. The current JSON and CSV files remain plaintext and exclude photos. The existing JSON checksum detects accidental corruption. It provides no authentication. The device database remains authoritative.

## Boundaries

Keep the legacy JSON reader (including its 5 MB limit), CSV writer and existing synthetic fixtures. Offer an encrypted full backup as a separate format. Never downgrade an unreadable encrypted file to JSON. Preserve the installation's SQLCipher key, even during replacement. A database file copy would couple recovery to the old key, schema and hardware.

Use the following ownership split when implementing.

| Boundary | Responsibility |
| --- | --- |
| Backup feature | Choose file, ask for secret, show preview and destructive confirmation, cancel on dismissal. Never hold file bytes or persist secrets in UI state after dismissal. |
| Book and bootstrap | Add a portable archive port alongside Archive in book.ts. Inject native file, secret and storage adapters. Provide export, inspect, discard and one-use apply. Keep the current synchronous JSON path separate. |
| Platform snapshot | Read a consistent SQLite snapshot over meals, history, order revisions, goals, operation receipts and media links. Use backupSchema and the same write and read-back checks as backup.ts. Extract a transaction-free internal writer before adding photos. Only the outer restore owns the transaction. |
| Format codec | Parse a versioned, authenticated stream with bounded lengths and an authenticated end marker. Reject missing, reordered, duplicate or extra chunks. No network, application state or SQL access. |
| Future sync | Treat restore as local recovery. Pause sync and reconcile identity, revisions and deletions separately before any upload. Never replay a restore as a series of remote deletes. |

Use an established maintained cross-platform encrypted archive or streaming library with password-based key derivation, integrity protection and documented resource limits. Select and review it in a dependency decision before implementation. Require native Android and iOS interoperability, low-memory measurements, test vectors, an upgrade path and a recovery rehearsal. Avoid bespoke cryptography. Never export database keys, account tokens, scan request history, draft photos, caches or logs. A scan account password reset must not unlock a backup. Explain loss of the independent backup secret before export.

## Payload and recovery

1. Authenticate the version and metadata. Put timestamps, counts and ownership links inside encryption. Keep archive format, data schema and catalogue versions independent. Preserve snapshots, dates, zones, currencies and payment kind without recomputing historical amounts from a newer catalogue.
2. Use an explicit media section for retained meal JPEGs and captions linked by meal ID and saved order JPEGs linked by ID and version. Only include images still owned by those records. Validate actual JPEG bytes and bounded dimensions, enforce the existing encoded size limit, reject orphan links and duplicate keys. Reuse the snapshot reader without photos for the record section. Do not use the recent 24-photo view for export.
3. Check capacity before export and restore. Stream bounded chunks to an uncommitted destination. Reopen and verify before reporting success. Keep the previous known-good file. On cancellation clean up app-owned temporary files and report any incomplete copy left by an external file provider.
4. Stage authenticated records in isolated encrypted scratch storage with a disposable key. Bound file, chunk, decoded image, record and total sizes before allocation. Verify every link, schema, receipt, count, foreign key, SQLite integrity and canonical read-back including captions and image contents. Never execute SQL from a file.
5. Display date range, counts, photo count and replacement consequences. Bind the preview to the verified scratch copy, current profile and a local write generation. Invalidate after mutations, reset, account change, backgrounding or dismissal. Never reopen a potentially substituted picker URI during apply.
6. After explicit confirmation acquire the exclusive maintenance lock, recheck the generation and replace records plus media in one transaction. Verify before commit. Roll back on disk exhaustion, failed write or failed comparison. Reopen reads only after commit. Clean scratch state on exit and next launch. No empty-diary fallback on key failure.
7. Keep manual plaintext export available with explicit privacy and photo-loss warnings. Preserve a private recovery copy before replacement. For future cloud users require an explicit local-versus-cloud reconciliation decision after restore.

## Proof required before enabling

| Synthetic exercise | Acceptance |
| --- | --- |
| Export on A and restore on clean B with unrelated device keys, offline | Identical historical totals, incomplete nutrients, captions, thumbnails, order versions, prepaid and estimated spending. Repeating an operation still creates no duplicate. |
| Wrong secret, modified header, interrupted stream, unsupported version, malformed image, excessive sizes | No replacement and no leakage to logs or external storage. |
| Cancel picker, dismiss preview, edit diary after preview, change account, swap source file | No stale or unconfirmed write. Discard is idempotent. |
| Kill during staging, run out of space mid-write, fail verification, restart repeatedly | Old or fully restored diary survives. Same installation key. No usable scratch data remains. |
| Legacy v1 import, >24 photos, shared order and meal image, deleted order, opt-out photo, missing caption | Preserve only valid retained links. Legacy import warns about lost photos. |
| Sign in to scans, sign out, reset and restore | No implicit uploads or session recovery. Explain separately how to delete user-held exports. |

Before expanding to cloud storage, review data inventory, purpose and consent, access and correction, retention, provider regions and transfers, account isolation, deletion and breach response. Require a separate decision on cloud keys and account recovery. Treat the review as a release prerequisite. This document does not certify legal compliance.
