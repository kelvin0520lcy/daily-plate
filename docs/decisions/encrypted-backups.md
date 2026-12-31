# D05 and Q03: Encrypted portable backups

This implementation refines the separate Phase 12 proposal. The database stays local and the scan service has no role in recovery. Choose a passphrase independent of the installation key and login. Losing it makes the backup unrecoverable. Each export is a new file. No scheduled upload or cloud ownership change.

Use the existing platform cryptography libraries, Android JCA (API 26+) and Apple CommonCrypto and CryptoKit, via a local Expo module. No additional service, third-party dependency, permission, billing or schema change. Rebuild native binaries. The format uses a single authenticated message so no chunk sequencing state is needed. This trades streaming capacity for simpler all-or-nothing validation. The implementation caps the UTF-8 payload at 16,000,000 bytes including a 5,000,000 byte record section. Larger diaries use the format under [Large diaries](#large-diaries). An oversized backup must fail explicitly, never omit photos.

## Compatibility

The binary file begins with ASCII DPLATE02, a random 16-byte salt and a random 12-byte nonce. The remainder is AES-256-GCM ciphertext with a 16-byte tag. Authenticate the magic and salt as additional data. Derive a fresh key with PBKDF2-HMAC-SHA256, 600,000 iterations, using the exact UTF-8 passphrase without trimming or normalization. No cost parameter is accepted from the file. Password length is 12 to 128 UTF-16 code units. Changes require a new format identifier. See [OWASP password derivation guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

The encrypted JSON contains format 2, a validated v1 record snapshot, and separate ordered photo links with captions or saved-order versions. No database key, account, token, temporary original, or draft is included. JSON and CSV are explicitly unencrypted legacy exports. Never fall back to JSON after authentication fails. A standalone SQLite file would bind recovery to the device and database format.

Restore reads only a bounded file and authenticates it before parsing. Rebuild in an isolated in-memory database. Check thumbnail framing, dimensions, owner links, revisions, coverage, foreign keys, integrity and read-back. Preview captures a snapshot, never a file path. Reject expired previews or changed database generations. Replace only on explicit confirmation in one exclusive transaction, retaining the destination key. No new plaintext temporary file is needed. Release the preview on cancellation or backgrounding. Runtime-managed strings cannot guarantee immediate memory erasure.

## Large diaries

Since Build 37, a diary that no longer fits the limits above is saved in pieces. Smaller ones keep the DPLATE02 file, so Build 36 can still restore them. Build 37 reads both.

The file is the ASCII text DPLATE03, then DPLATE02 messages, each after its length as four big-endian bytes. The first message holds the records, an outline that names each photo by SHA-256, and the ordered list of photo bundles with a random archive ID. Every bundle repeats the archive ID and its own ID inside the encryption, so pieces can't be reordered, dropped or taken from another backup. Bundles target 8 MB, so memory use stays flat. The records must fit one 16 MB message, which is about 10,000 meals of three foods.

Restore checks each photo and puts it in `photo_inbox`, a table in the encrypted diary. Confirming replaces the diary in one transaction. Cancelling clears the inbox. No plaintext file is written.

## Verification

Run `sh tools/test-portable.sh` with JDK 17. macOS also builds the Swift codec and exercises both directions. Synthetic checks include a 6 MB payload, Unicode, wrong password, modifications and file length changes. Run the database and UI suites with `npm run check`. Verify the entire picker flow on each target before distribution. No claim of regulatory certification. Revisit the size limit and key recovery before enabling cloud sync. A restored snapshot must never implicitly issue cloud deletions.
