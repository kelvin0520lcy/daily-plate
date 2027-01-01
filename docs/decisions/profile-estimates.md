# Profile and estimated daily needs

D03 and D05, for the build after 33

Someone who doesn't know what to enter as a goal can record a few details and get a suggestion. The calculation is ordinary arithmetic in `packages/core/src/needs.ts`. It runs offline, calls no model and costs nothing.

## Formulas

| Value | Rule | Source |
| --- | --- | --- |
| Calories at rest | 10 × kg + 6.25 × cm − 5 × age, then + 5 for men or − 161 for women | [Mifflin and St Jeor, 1990](https://pubmed.ncbi.nlm.nih.gov/2305711/), 498 adults aged 19 to 78 |
| Activity | × 1.4, 1.6, 1.8 or 2.0 | [EFSA, 2013](https://air.unimi.it/retrieve/dfa8b991-d909-748b-e053-3a05fe0a3a96/3005.pdf) |
| Lose weight or cut | − 500 kcal, never below 1,200 for women or 1,500 for others | [AHA/ACC/TOS guideline, 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/table/T4) |
| Build muscle | + 360 kcal, the low end of 1,500 to 2,000 kJ | [Slater and colleagues, 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710320) |
| Lose fat and build muscle | − 250 kcal, with the same floors | Our midpoint. [Murphy and Koehler, 2022](https://portal.fis.tum.de/en/publications/energy-deficiency-impairs-resistance-training-gains-in-lean-mass-/) found a deficit of about 500 kcal prevents lean mass gains |
| Protein | 0.8 g/kg, or 1.2 from age 50 | [HealthHub Singapore](https://www.healthhub.sg/live-healthy/seniors-need-more-protein) |
| Protein, losing weight | 1.2 g/kg | [Leidy and colleagues, 2015](https://cris.maastrichtuniversity.nl/en/publications/the-role-of-protein-in-weight-loss-and-maintenance/) |
| Protein, building muscle | 1.6 g/kg | [Morton and colleagues, 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/) |
| Protein, cutting or doing both | 2.0 g/kg, up to 35% of energy | [ISSN, 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153), top of 1.4 to 2.0. It adds that 2.3 to 3.1 may help lifters in a deficit |
| Fat, saturated fat, fibre, sodium | Up to 30% and 10% of energy, at least 25 g, up to 2,000 mg | [WHO healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet) |

Carbohydrate is the remaining energy. Fat drops as low as 20% before carbohydrate falls under 45%. Total sugar has no estimate because the advice is about free sugars. Calories round to 50 and grams to 5. The formula was more than 10% off for [about 22% of people tested](https://pubmed.ncbi.nlm.nih.gov/12963943/).

These parts are our own judgement, not from a source: the 250 kcal deficit, the 35% protein cap, protein counts weight only up to a BMI of 30, "prefer not to say" uses the midpoint of the two formulas, the height, BMI and 1,200 kcal limits on who gets an estimate, and a note appears when someone with a BMI under 23 chooses a goal that eats less.

## Who gets no estimate

- Anyone before the year they turn 19, or after the year they turn 78.
- Anyone shorter than 140 cm or taller than 210 cm, or with a BMI under 16 or over 50.
- Anyone whose estimate comes out under 1,200 kcal, even without eating less.
- Anyone who says that pregnancy, breastfeeding, kidney disease, diabetes, an eating disorder or a prescribed diet applies. One yes or no is stored, never which one.
- Anyone whose goal means eating less, with a BMI under 18.5, or whose needs are already at the calorie floor.

They can still save a profile and enter goals by hand.

## Goals stay under the person's control

An estimate only fills the goal form, and nothing is stored until **Save goals**. If goals exist, the current values are shown beside the estimates and the person chooses between filling the empty ones and replacing them. Changing the profile later never changes goals.

## Storage and compatibility

Migration 8 adds a single-row `profile` table to the encrypted diary. Scans don't receive it.

- **Encrypted backup and cloud sync** include it, as an optional `profile` field in the records. Two different edits ask which to keep, and a deletion reaches other phones.
- **JSON and CSV** leave it out because anyone can read those files.
- **Restoring** a file without a profile keeps the one on the phone.
- **Find missing meals** still copies meals only. **Reset** deletes the profile with the diary.

Build 33 and earlier reject an encrypted backup or cloud copy that holds a profile, and leave their own diary unchanged. Sync then reports a passphrase problem, so update every synced phone before saving a profile. An older app cannot open an upgraded diary. Keep an encrypted backup from before the upgrade.
