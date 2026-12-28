# S03 · Account scan limits

Status: applied to Daily Plate testing. No production changes.

The private scan membership holds a daily allowance of 1 to 60 attempts. Existing and new memberships default to 30. No membership means no access. An operator set the original pilot membership to 60 separately after deployment. The migration never identifies a privileged account by name, age, signup order or profile fields.

The gateway still resolves a live identity before reserving a request. PostgreSQL serialises reservations on the policy row. A regular reservation counts against the account across all devices, including failed attempts after reservation. Evaluation reservations retain their independent campaign allowance. All reservations draw on the same US$5 monthly ceiling. Both periods follow Singapore time.

Only a database operator may adjust a membership. Verify the account UUID out of band. Use a parameterised update on the existing row and check the affected count equals one.

```sql
update plate_private.scan_access set daily_limit = $1 where user_id = $2 returning daily_limit;
```

Restore 30 with the same operation. Prior usage remains counted. Removing membership blocks new reservations. Never reset the ledger to free up capacity.

The read-only plate_scan_quota RPC accepts no account parameter. A private helper checks the active session and returns only today's usage and limit, or null without a live approved identity. No private schema access, write privilege, new dependency, device permission or additional model call is required. Older builds retain the same scan contract and may cache a denial until restart or the next day.

Run the disposable PostgreSQL race test for concurrent last attempts, duplicate submissions, live identity checks, changes of limit, denial of edits and the shared budget. Never run it on hosted data.
