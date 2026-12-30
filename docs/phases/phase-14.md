# Phase 14 · Local diary reconciliation and registration

S03, D05 and Q03. Build 15 addresses account onboarding and recovery on one installation. No new library, OS permission, table, key format or paid service. Authentication uses the existing project. Username is an editable display name stored as Supabase Auth user metadata. Only the verified UUID selects an account. Never put diary data in Auth metadata. Email delivery and scan eligibility remain provider and pilot settings.

## Ownership decision

The device diary and each private diary remain independently encrypted. Camera sign-in historically enabled analysis in the device diary. Opening an account can therefore show an empty history. Sign-out retains the account database and closes its session locally. Never attach the shared diary to the next person signing in.

The signed-in user can request a review of shared meals on this installation. Open only the fixed device file with its existing key and a separate read-only query connection. Compare stable meal IDs and copy receipts. Review the date range, count, photo count and destination. A shared phone can contain more than one person's entries. Copy only if the complete selection belongs to the current user. A user needing a subset should leave the preview and log individual meals.

On confirmation recheck the session instance, destination generation and source manifest. Load one meal and thumbnail at a time. Insert missing meals, nutrition, costs, captions, photos and copy receipts in one exclusive destination transaction. Preserve the source. A repeated copy skips the same IDs, including already copied meals deleted from the account. Existing account edits win. No transfer of saved orders, goals or other account records. Backgrounding invalidates review. The portable backup format already includes receipts.

## Verification and recovery

Run the ownership UI test with simulated authentication, the database recovery tests with SQLite and the full offline suite. The UI test cancels a preview, copies, signs out and reopens the same account. Database tests cover a conflicting edit, another account, a mid-copy failure, stale previews and deletion. The offline Maestro account flow exercises both forms without sending registration mail.

Keep the old installation and export each diary before reset or phone replacement. If nothing is found, check the original date, login and device. A different phone requires a separate encrypted backup. Do not reset either diary to fix an empty view. Cloud exchange, automatic conflict resolution and propagation of deletions across devices still require separate consent, security review and server rollout.
