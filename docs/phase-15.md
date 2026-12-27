# Phase 15 · Personal portions and Android review

Build 17 covers S04, Q02 and Q03. Install over build 16 after exporting an encrypted backup. No migration, dependency, new permission, extra model invocation or paid upgrade. Schema 6 remains required. Preserve the installation and use a forward fix if rollback is needed.

## Evidence and limits

- [Google's Material research](https://design.google/library/expressive-material-design-google-research) informed the grouped totals, highlighted active tab and distinct action states. [Android accessibility guidance](https://developer.android.com/guide/topics/ui/accessibility/apps) informed target sizes, text labels and selection state. Progress tracks only appear for complete readings with an applicable target. Existing written comparisons remain authoritative.
- A [systematic review of portion estimation aids](https://pubmed.ncbi.nlm.nih.gov/31999347/) supports testing visual portion aids. These drawn plates are fraction selectors. They cannot establish depth, mass or hidden ingredients. Cup conversions use the food-specific [Phase 11 references](phase-11.md). Retain raw estimates for undo. Never treat model-estimated cup volumes as measured portions.
- Personalization uses the current diary's saved orders. A single title match and one-to-one ingredient match are required. Ambiguous, uncertain, recipe, barcode, single-item and implausibly different matches are skipped. Applying amounts is optional. No saved nutrients or price are substituted by the portion button. Update the saved order to change the reference. No training data or separate correction history is collected.
- Synthetic tests check fraction rounding, mixed and ambiguous rice descriptions, matching and undo. These verify calculations, not real-world accuracy gains. Qualification still needs held-out meals with independently weighed edible components and label comparisons. In particular, a good mass estimate cannot establish cooking oil or sodium.
- [NIST password guidance](https://pages.nist.gov/800-63-4/sp800-63b.html) informed the sign-up minimum. New client checks are limited to common patterns and account-derived strings. They do not cover breach databases or enforce policy for other clients. Supabase's [hosted control](https://supabase.com/docs/guides/auth/password-security) remains a paid feature. Private tables intentionally deny direct clients. No policy was added to suppress an informational advisory.

## Repeatable device checks

Use only a disposable account and clean test devices. Check the release version, sign-up, diary, orders, goals, camera, servings, label and backup entry flows in .maestro. The upgrade flow expects a single 240 kcal Toast fixture. Run the fresh diary and recipe flows on a clean second installation.

For sync, keep GPT off, enable sync on both devices with the same separate passphrase and leave both on Home. Log the fixture on A, wait for B, then edit on B and check A. Verify a deletion in the opposite direction. Test a conflicting edit and deletion separately using the database suite. Only erase the disposable cloud copy. Confirm stale devices stop and the local records remain. Sign out and remove the disposable account when finished.
