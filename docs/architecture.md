# Architecture and data ownership

[Overview](../README.md) | [Delivery sequence](roadmap.md) | [Review and recovery](delivery.md)

**Decision** — Use a modular mobile app with explicit feature boundaries. Put the network boundary around the one operation that needs remote credentials and shared cost control. This keeps the common logging path independent of deployment, connectivity and login. The trade-off is that losing the phone without a backup loses the diary.

## Dependency direction

```mermaid
flowchart TD
  R[Expo Router and app startup] --> U[Feature screens]
  R --> L[Local storage adapter]
  R --> S[Scan client adapter]
  U --> A[Feature use cases and ports]
  A --> C[Pure TypeScript core]
  L -. implements .-> A
  S -. implements .-> A
  L --> D[(SQLCipher on phone)]
  S --> V[Versioned contracts]
  S -->|Opt-in HTTPS| G[Supabase scan function]
  G -->|Generated schemas| V
  G --> P[(Access and usage only)]
  G --> M[Vision provider adapter]
```

Arrows show dependencies. The dashed arrows mean an adapter implements an interface owned by its caller. At runtime, app startup passes the adapter to that caller. A test can pass a fake clock, repository or scanner the same way.

### Source map

| Location | Owns | Boundary |
| --- | --- | --- |
| `apps/mobile/app/` | Expo Router entry and layout | Thin route files. No logic |
| `apps/mobile/src/bootstrap/` | Startup, fonts, account switching and wiring | The only place that chooses concrete adapters |
| `apps/mobile/src/shell/` | Navigation between screens and the draft in progress | Opened by bootstrap. Uses features through their entry points |
| `apps/mobile/src/features/<name>/` | Screens, draft rules and ports for one capability | `index.ts` re-exports the public parts and `model.ts` holds shared types. Everything else is private |
| `apps/mobile/src/platform/` | Native and network adapters, grouped below | Converts native errors and rows into typed results |
| `apps/mobile/src/ui/` | Shared accessible controls and visual tokens | No business rules or storage |
| `packages/core/` | Portions, nutrients, money, rankings and summaries | Pure strict TypeScript. No React, I/O, SDKs or app imports |
| `packages/contracts/` | Zod schemas and versioned JSON Schema for the scan API | No UI, database rows, secrets or provider response objects |
| `supabase/` | Scan function, provider adapter, migrations and integration tests | Knows nothing about the diary schema |
| `tools/`, `eval/`, `docs/` | Catalogue import, checks, benchmarks and decisions | Only synthetic or redistribution-approved fixtures in Git |

Two areas are large enough to need their own folders.

| `features/capture/` | Holds |
| --- | --- |
| `camera/` | Taking or choosing a photo, the scan itself (`useMealAnalysis`), label scans and sign-in |
| `review/` | Checking a result: portions, ingredient rows, serving pickers and warnings |
| `estimation/` | Pure functions that turn a scan or a dish name into grams and nutrients. No React |

| `platform/` | Holds |
| --- | --- |
| `session.ts` | Opens one encrypted diary and connects its repositories |
| `storage/` | SQLCipher key handling, migrations, schemas and repositories |
| `backup/` | JSON, CSV and encrypted `.plate` files, restore and device recovery |
| `sync/` | Merge rules, the sync engine and the cloud exchange |
| `account/` | Profiles, sessions and the scan client |
| `camera/` | Camera view, photo files, thumbnails and the offline classifier |
| `reminders.ts` | [Meal reminders](decisions/meal-reminders.md), kept by Android outside the diary |

`npm run lint` enforces these boundaries and rejects import cycles. To add a feature, create the folder with an `index.ts`, render it from the shell and put any native access behind an interface that bootstrap supplies.

### Feature ownership

| Feature | Public capability | Dependency rule |
| --- | --- | --- |
| Diary | Start draft, confirm, revise, copy, delete and read meals by date | Sole writer of confirmed meals during normal use |
| Catalogue | Find foods by alias or barcode, resolve portions, manage private labels and recipes | Return a versioned value copy to the draft |
| Saved orders | Save a version, create a fresh draft, explicitly replace a favourite | Never writes meals or changes earlier versions |
| Goals and spending | Set effective-dated targets and budgets, read remaining amounts | Uses diary read results and core calculations |
| Insights and dinner | Read weekly coverage and rank saved choices | Read-only consumers of public queries |
| Capture | Produce editable plate or label candidates, handle barcode and manual fallback | Cannot invoke a diary write |
| Backup and settings | Export, validate, restore, reset, manage optional session | Exclusive maintenance operation for whole-store replacement |

Compose features through a screen-level coordinator or a narrow query interface. For instance, the dinner screen requests saved choices and the day's remaining amounts, then calls a pure ranking function. Avoid bidirectional imports. Enforce import restrictions and cycle checks in CI. Keep one implementation of every rule and reuse it for preview and confirmation.

## One write path

1. Manual entry, copy, favourite, barcode and scan each produce a local draft. Assign a stable operation ID once per save intent. A copy gets a new meal ID. Preserve the original scan for undo while editing.
2. Resolve ambiguous foods on the phone. Validate finite positive quantities, compatible units and source basis. Display inferred portions separately from nutrient provenance. Show a preview using the same calculation that will run at confirmation.
3. Only explicit confirmation submits a command. An edit carries the existing meal ID and expected revision. Reject stale edits with a reload option. A repeated operation ID returns the original outcome without another insert or update.
4. In one exclusive local transaction, check the operation ID, write the meal, its items, nutrient snapshots and operation receipt. A failure rolls back all rows. Keep the draft for retry. Parameterise data values and enable foreign keys on every connection.
5. Refresh reads for affected dates after commit, including both dates of a moved meal. Derive totals from committed snapshots. A cancelled draft, failed scan or stale network reply contributes nothing.

## Local data model

These are logical records. Introduce physical tables with the relevant feature and add indexes for measured query paths. Use stable IDs, explicit units and versioned migrations.

| Aggregate | Key records and constraints |
| --- | --- |
| Catalogue | `foods` with source ID, version, basis, preparation, provenance, date and reuse status. Child `nutrient_values`, `aliases`, `portions` and text barcodes. Recipes record ingredient versions and final cooked yield |
| Diary | `meals` with ID, revision, timestamp, local date, time zone, optional price in integer cents, currency, price date and payment state. A typed meal keeps its dish name and whether it began as a recipe estimate; a photo caption stays with the photo. Index local date. `meal_items` hold names, amounts, basis, source version and uncertainty. `nutrient_snapshots` retain original and scaled values by item and nutrient. Unique `operation_receipts` guard retries |
| Profile | One optional `profile` row with birth year, height, weight, sex, activity, aim and one yes or no safety answer. See the [estimate decision](decisions/profile-estimates.md) |
| Name | One optional `person` row with the name the app uses and the last day it greeted. Not in backups or sync. See the [name decision](decisions/preferred-name.md) |
| Preferences | `goals` and `budgets` effective on a local date, with days before the first targets borrowing them unless they were cleared, nutrient pins, `saved_orders` and `saved_order_items` keyed by order and version. Snapshot portions, stall nickname, price and date |
| Maintenance | Schema version, export format version and catalogue version evolve independently. Export includes private records and historical snapshots. Exclude tokens, device keys, temporary photos and transient drafts |

**Proposed defaults for ambiguous cases**

- Keep the meal's recorded local date when the device changes zones. Weeks start Monday. Backdating uses the selected date's targets. Display overspend explicitly.
- A blank is unknown. A measured zero is known. Sum known contributions and show known item count over total items for each nutrient. A day with no entries is blank. Weekly averages use logged days, disclose partial coverage and suppress a nutrient average if entirely unknown.
- Track kcal, protein, carbohydrates, fat, fibre, total sugar, saturated fat and sodium. Keep added sugar distinct. Support extra nutrient IDs such as calcium and iron. Preserve reported energy, divide kJ by 4.184, normalise sodium to mg and round only for display.
- Scale by consumed quantity divided by source quantity. Scale a batch by serving weight divided by final cooked yield. Use cooked records for cooked foods. Require density for mass/volume conversions. Choose a complete dish or its ingredients once, including oils.
- Calculate spending separately in SGD and MYR. Treat prepaid as zero additional cash, retain its status and show separately from free and unknown prices. Display incomplete spending when any price is missing. Never imply that a partial total guarantees affordability.
- Apply inclusive remaining cash and energy limits in the selected currency. Rank eligible positive prices by protein per dollar, then lower price and stable ID. Display unknown price, missing nutrition, free and prepaid options separately with reasons. Show price date and assumptions. A protein target is a progress goal by default.

## Local account isolation

See the [ownership decision](decisions/account-isolation.md). Startup resolves the active profile from device-only storage. Opening an account verifies the password with Supabase and prepares the account database before changing the active profile. Each switch remounts the diary, closes the previous connection and invalidates its scan client. File selection, export and reset always use the current connection. The original device diary has no account owner.

## Local photo ownership

The [photo retention decision](decisions/local-meal-photos.md) adds encrypted thumbnails and captions to confirmed meals. Archived food data stays independent of local photos. Repeating a photographed entry never needs a new scan. [Encrypted recovery](decisions/encrypted-backups.md) preserves thumbnails and their ownership links. Legacy JSON restore drops photos.

## Optional scan boundary

See the [automatic analysis decision](decisions/automatic-analysis.md) for the current client contract, offline behaviour and release gates. Locale, free-text notes and follow-up questions remain outside v1.

**Phone** — Request camera access on demand. Disclose automatic uploads during sign-in and on the signed-in meal camera. Label uploads need a separate confirmation. Re-encode JPEG, strip and verify metadata, limit the long edge to 1,024 pixels and the file to 1,000,000 bytes. Clean temporary files on cancel, completion, error and next startup. Never upload in the background.

**Contract** — A signed-in request to `POST /scan` carries a schema version, request ID, plate or label mode, crop, locale and bounded optional note. Reject URLs. The gateway validates bytes, decoded dimensions, actual image type, fields and limits independently. Generate JSON Schema from the versioned contracts and validate examples in both runtimes. Check semantic constraints separately, including conflicting serving bases.

**Output** — Plate candidates contain food names, preparation, edible grams, alternatives and uncertainty. Labels contain printed numbers, units and serving basis. Neither supplies authoritative local IDs. Resolve personal corrections first, then barcode or label, aliases and ingredient matches. Offer a custom entry on a miss. Let the user adjust individual amounts, gravy, leftovers and serving fractions, with at most one optional clarification. Any small/large range is a recalculated scenario.

**Failure** — Track request ID and draft revision. Renew the session first, with its own limit of 10 seconds. After 32 seconds for the scan itself, cancellation, a new edit or leaving the screen, invalidate the pending result. Opening another app does not cancel it. See [unfinished meals](decisions/unfinished-meals.md). Keep manual editing available on denial, quota, refusal, invalid output or timeout. Disable provider and client automatic retries. A deliberate new scan requires a new ID and explicit action. See [gateway controls](delivery.md#paid-scan-controls).

## Worked extension — add a new nutrient

Add the nutrient ID, canonical unit and display metadata to the core registry. Extend importer mappings and supported label contracts, then add fixtures for missing, zero and known quantities. The item-level snapshot rows already accept nutrient IDs, so historical meals show missing coverage until explicitly edited. Test the pin selector, summaries and export round trip. The diary write path and unrelated screens should stay unchanged.

Record a short decision in `docs/decisions/` when changing data ownership, introducing a service, adding a major dependency or breaking compatibility. Capture the problem, alternatives, trade-offs, migration and condition for revisiting it.

## Portable recovery

See the [Phase 12 design](decisions/portable-recovery.md) for the proposed encrypted archive boundary, media ownership and recovery gates. Current JSON and CSV remain unencrypted and exclude photos.
