import test from "node:test";
import assert from "node:assert/strict";
import {
  activities,
  aims,
  estimateNeeds,
  fitAround,
  sexes,
  type Profile,
} from "../src/index";

const base: Profile = {
  birthYear: 1996,
  heightCm: 170,
  weightKg: 65,
  sex: "male",
  activity: "moderate",
  aim: "maintain",
  care: false,
};
function ready(change: Partial<Profile> = {}) {
  const needs = estimateNeeds({ ...base, ...change }, 2026);
  if (needs.kind !== "ready") throw Error(needs.reason);
  return needs;
}
const unavailable = (change: Partial<Profile>) =>
  estimateNeeds({ ...base, ...change }, 2026).kind === "unavailable";

test("matches Mifflin-St Jeor worked by hand", () => {
  // 650 + 1062.5 - 150 + 5 = 1567.5, then 1.6 for activity.
  const needs = ready();
  assert.equal(needs.resting, 1570);
  assert.equal(needs.maintenance, 2510);
  assert.deepEqual(needs.targets, {
    energy: 2500,
    protein: 50,
    carbs: 385,
    fat: 85,
    fibre: 25,
    sodium: 2000,
    saturatedFat: 27,
  });
  assert.equal(ready({ sex: "female" }).resting, 1400);
  assert.equal(ready({ sex: "unspecified" }).resting, 1480);
});

test("aims change energy and protein by the published amounts", () => {
  assert.equal(ready({ aim: "lose" }).targets.energy, 2000);
  assert.equal(ready({ aim: "gain" }).targets.energy, 2850);
  // Cutting eats as little as losing weight, with the protein of lifters.
  const cut = ready({ aim: "cut" }).targets;
  assert.deepEqual([cut.energy, cut.protein], [2000, 130]);
  const both = ready({ aim: "recomp" }).targets;
  assert.deepEqual([both.energy, both.protein], [2250, 130]);
  const capped = ready({
    aim: "cut",
    sex: "female",
    birthYear: 1966,
    heightCm: 150,
    weightKg: 67,
    activity: "low",
  });
  assert.ok(capped.targets.protein! * 4 <= capped.targets.energy! * 0.35);
  assert.match(capped.notes.join(), /35% of calories/);
  assert.deepEqual(
    aims.map((aim) => ready({ aim }).proteinPerKg),
    [1.2, 2, 2, 0.8, 1.6],
  );
  assert.equal(ready({ birthYear: 1976 }).proteinPerKg, 1.2);
  assert.equal(ready({ birthYear: 1977 }).proteinPerKg, 0.8);
});

test("gives no estimate where the formulas don't fit", () => {
  assert.ok(unavailable({ care: true }));
  assert.ok(unavailable({ birthYear: 2008 }));
  assert.ok(!unavailable({ birthYear: 2007 }));
  for (const aim of ["lose", "cut", "recomp"] as const)
    assert.ok(unavailable({ aim, weightKg: 53 }));
  assert.ok(!unavailable({ aim: "maintain", weightKg: 53 }));
  const healthy = /already in the healthy range/;
  assert.match(ready({ aim: "lose" }).notes.join(), healthy);
  assert.doesNotMatch(
    ready({ aim: "lose", weightKg: 80 }).notes.join(),
    healthy,
  );
  // Small and older: maintenance is already below the floor.
  assert.ok(
    unavailable({
      aim: "lose",
      sex: "female",
      birthYear: 1950,
      heightCm: 148,
      weightKg: 43,
      activity: "low",
    }),
  );
});

test("an unsupported profile never gets an automatic goal", () => {
  const small = { sex: "female", heightCm: 100, weightKg: 25 } as const;
  for (const aim of aims)
    for (const birthYear of [1900, 1946, 1996])
      assert.ok(unavailable({ ...small, aim, birthYear }), aim + birthYear);
  assert.ok(!unavailable({ birthYear: 1948 }));
  assert.ok(unavailable({ birthYear: 1947 }));
  // 140 to 210 cm.
  assert.ok(!unavailable({ heightCm: 140, weightKg: 45 }));
  assert.ok(unavailable({ heightCm: 139, weightKg: 45 }));
  assert.ok(!unavailable({ heightCm: 210, weightKg: 100 }));
  assert.ok(unavailable({ heightCm: 211, weightKg: 100 }));
  // A BMI of 16 to 50, at 200 cm.
  assert.ok(!unavailable({ heightCm: 200, weightKg: 64 }));
  assert.ok(unavailable({ heightCm: 200, weightKg: 63.9 }));
  assert.ok(!unavailable({ heightCm: 200, weightKg: 200 }));
  assert.ok(unavailable({ heightCm: 200, weightKg: 200.1 }));
  // No aim suggests less than 1,200 kcal, even without a deficit.
  const low = { sex: "female", activity: "low", birthYear: 1948 } as const;
  assert.ok(unavailable({ ...low, heightCm: 140, weightKg: 35 }));
});

test("every estimate stays within safe and consistent bounds", () => {
  for (const sex of sexes)
    for (const activity of activities)
      for (const aim of aims)
        for (const birthYear of [2007, 1986, 1966, 1948])
          for (const heightCm of [145, 170, 195])
            for (const bmi of [17, 19, 24, 32, 45]) {
              const weightKg = Math.round(bmi * (heightCm / 100) ** 2);
              const profile = {
                ...base,
                sex,
                activity,
                aim,
                birthYear,
                heightCm,
                weightKg,
              };
              const needs = estimateNeeds(profile, 2026);
              const at = JSON.stringify(profile);
              if (needs.kind !== "ready") continue;
              const t = needs.targets;
              assert.ok(t.energy! >= 1200, at);
              if (["lose", "cut", "recomp"].includes(aim)) {
                assert.ok(t.energy! >= (sex === "female" ? 1200 : 1500), at);
                assert.ok(t.energy! <= needs.maintenance + 30, at);
              }
              const sum = 4 * (t.protein! + t.carbs!) + 9 * t.fat!;
              assert.ok(Math.abs(sum - t.energy!) <= 10, at);
              const share = (4 * t.protein!) / t.energy!;
              assert.ok(share <= 0.35, at + share);
              assert.ok((4 * t.carbs!) / t.energy! >= 0.43, at);
              assert.ok((9 * t.fat!) / t.energy! <= 0.32, at);
            }
});

test("estimates filled around someone's own goals add up to their calories", () => {
  const needs = estimateNeeds(
    {
      birthYear: 1996,
      heightCm: 170,
      weightKg: 70.5,
      sex: "male",
      activity: "moderate",
      aim: "maintain",
      care: false,
    },
    2026,
  );
  assert.ok(needs.kind === "ready");
  for (const own of [
    { energy: 2000, protein: 90 },
    { energy: 1500 },
    { energy: 2000, fat: 80 },
    { energy: 2000, protein: 100, carbs: 200 },
  ]) {
    const { energy, protein, carbs, fat } = fitAround(needs.targets, own);
    assert.equal(energy, own.energy);
    const sum = protein! * 4 + carbs! * 4 + fat! * 9;
    assert.ok(Math.abs(sum - own.energy) <= 25, JSON.stringify(own) + sum);
  }
  assert.deepEqual(fitAround(needs.targets, {}), needs.targets);
  const full = fitAround(needs.targets, { energy: 1000, protein: 250 });
  assert.equal(full.carbs, undefined);
});
