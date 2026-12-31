import test from "node:test";
import assert from "node:assert/strict";
import {
  scale,
  cents,
  spending,
  recipe,
  week,
  remaining,
  goalsOn,
  usualCurrency,
  type Goals,
  type Purchase,
} from "../src";
const paid = (price: number, currency: "SGD" | "MYR" = "SGD"): Purchase => ({
  kind: "paid",
  cents: price,
  currency,
  date: "2026-12-25",
});
const ingredient = {
  name: "A",
  basis: 40,
  amount: 60,
  values: { energy: 160, protein: 12 },
};
test("money uses integer cents and separates missing, free and prepaid", () => {
  assert.equal(cents("5.5"), 550);
  assert.equal(cents("0"), 0);
  for (const value of ["", "-1", "1.234", "NaN", "1e4"])
    assert.throws(() => cents(value));
  const sum = spending([
    paid(0),
    paid(800),
    paid(200, "MYR"),
    undefined,
    { kind: "prepaid" },
  ]);
  assert.deepEqual(sum, {
    SGD: 800,
    MYR: 200,
    missing: 1,
    prepaid: 1,
    estimated: { SGD: 0, MYR: 0 },
  });
  assert.equal(remaining(sum, "SGD", 500), -300);
  assert.equal(remaining(sum, "MYR", undefined), null);
});
test("cook once, scale to a serving and keep incomplete nutrients unknown", () => {
  const dish = recipe(
    "Batch",
    [ingredient, { ...ingredient, name: "B", values: { energy: 160 } }],
    120,
    30,
  );
  assert.deepEqual(scale(dish).scaled, { energy: 120 });
  assert.throws(() => recipe("Bad", [ingredient], 0, 30));
  assert.throws(() => recipe("Bad", [dish, ingredient], 50, 25));
});
test("Monday weeks count only logged days and keep nutrient coverage", () => {
  const summary = week(
    "2027-01-01",
    (day) =>
      day === "2026-12-28" || day === "2027-01-01"
        ? [
            {
              items: [
                scale({
                  ...ingredient,
                  basis: 1,
                  amount: 1,
                  values: { energy: day.endsWith("28") ? 100 : 300 },
                }),
              ],
              purchase: paid(200),
            },
          ]
        : [],
    "2027-01-04",
  );
  assert.equal(summary.days[0]!.day, "2026-12-28");
  assert.equal(summary.logged, 2);
  assert.deepEqual(summary.average.energy, {
    value: 200,
    days: 2,
    complete: true,
  });
  assert.equal(summary.average.sodium.value, null);
  assert.equal(summary.total.energy.value, 400);
  assert.equal(summary.cash.SGD, 400);
  assert.equal(summary.days[1]!.values.energy.value, null);
  assert.equal(
    week("2026-01-01", () => [], "2026-01-01").average.protein.value,
    null,
  );
});

test("unknown days never depress the weekly mean, measured zero still counts", () => {
  const summary = week(
    "2026-12-22",
    (day) =>
      day > "2026-12-23"
        ? []
        : [
            {
              items: [
                scale({
                  ...ingredient,
                  basis: 100,
                  amount: 100,
                  values:
                    day === "2026-12-21"
                      ? { energy: 123 }
                      : { protein: day === "2026-12-22" ? 40 : 0 },
                }),
              ],
            },
          ],
    "2026-12-28",
  );
  assert.equal(summary.average.energy.value, 123);
  assert.equal(summary.average.protein.value, 20);
  assert.equal(summary.average.protein.days, 2);
  assert.equal(summary.average.sodium.days, 0);
  assert.equal(summary.logged, 3);
});

test("averages leave out today and prefer days with every value known", () => {
  const food = (values: Goals["targets"]) =>
    scale({ ...ingredient, basis: 100, amount: 100, values });
  const read = (day: string) =>
    day === "2026-12-21"
      ? [{ items: [food({ energy: 1000, protein: 40 })] }]
      : day === "2026-12-22"
        ? [{ items: [food({ energy: 500, protein: 10 }), food({ energy: 1 })] }]
        : day === "2026-12-23"
          ? [{ items: [food({ energy: 80 })] }]
          : [];
  const on = (today: string) => week("2026-12-21", read, today);
  const { average, logged, counted } = on("2026-12-23");
  assert.equal(logged, 3);
  assert.equal(counted.length, 2);
  assert.equal(average.energy.value, 750.5);
  assert.deepEqual(average.protein, { value: 40, days: 1, complete: true });
  // Only partly known days: the least the average can be.
  const short = week(
    "2026-12-22",
    (d) => (d > "2026-12-21" ? read(d) : []),
    "2026-12-23",
  );
  assert.deepEqual(short.average.protein, {
    value: 10,
    days: 1,
    complete: false,
  });
  // Today alone shows what it holds so far.
  const first = week(
    "2026-12-21",
    (d) => (d === "2026-12-21" ? read(d) : []),
    "2026-12-21",
  );
  assert.equal(first.average.energy.value, 1000);
});

const from = (day: string, targets: Goals["targets"], sgd?: number): Goals => ({
  day,
  targets,
  limits: sgd === undefined ? {} : { SGD: sgd },
  pins: [],
});

test("each day keeps the goals that were in force on it", () => {
  const saved = [
    from("2026-12-20", { energy: 1800 }),
    from("2026-12-10", { energy: 2200 }),
  ];
  assert.equal(goalsOn("2026-12-10", saved).targets.energy, 2200);
  assert.equal(goalsOn("2026-12-19", saved).targets.energy, 2200);
  assert.equal(goalsOn("2026-12-20", saved).targets.energy, 1800);
  assert.equal(goalsOn("2027-01-01", saved).targets.energy, 1800);
});

test("days before the first targets borrow them", () => {
  const saved = [
    from("2026-12-20", { energy: 1800 }),
    from("2026-12-10", { energy: 2200 }, 2000),
  ];
  assert.equal(goalsOn("2026-12-09", saved).targets.energy, 2200);
  assert.equal(goalsOn("2020-01-01", saved).limits.SGD, 2000);
  assert.deepEqual(goalsOn("2026-12-09", []).targets, {});
});

test("a day with only a cash limit keeps it and borrows the first targets", () => {
  const saved = [
    from("2026-12-01", {}, 1500),
    from("2026-12-10", { energy: 2200 }, 3000),
  ];
  const day = goalsOn("2026-12-05", saved);
  assert.equal(day.targets.energy, 2200);
  assert.equal(day.limits.SGD, 1500);
});

test("targets cleared on purpose stay cleared", () => {
  const saved = [
    from("2026-12-01", { energy: 2000 }),
    from("2026-12-05", {}),
    from("2026-12-10", { energy: 2200 }),
  ];
  assert.deepEqual(goalsOn("2026-12-07", saved).targets, {});
});

test("a new meal starts in the currency of the budget, or the last meal", () => {
  const here = "Asia/Kuala_Lumpur";
  assert.equal(usualCurrency({ MYR: 2500 }, "SGD", "Asia/Singapore"), "MYR");
  assert.equal(usualCurrency({ SGD: 1, MYR: 1 }, "SGD", here), "SGD");
  assert.equal(usualCurrency({}, "SGD", here), "SGD");
  assert.equal(usualCurrency({}, undefined, here), "MYR");
  assert.equal(usualCurrency({}, undefined, "Europe/Paris"), "SGD");
});

test("clearing today does not borrow a goal that starts tomorrow", () => {
  const saved = [from("2026-12-10", {}), from("2026-12-11", { energy: 1700 })];
  assert.deepEqual(goalsOn("2026-12-10", saved).targets, {});
  assert.equal(goalsOn("2026-12-11", saved).targets.energy, 1700);
});

test("cleared targets stay cleared with a cash limit, and earlier days too", () => {
  const cleared = { ...from("2026-12-10", {}, 1800), cleared: true as const };
  const saved = [cleared, from("2026-12-11", { energy: 2100 })];
  assert.deepEqual(goalsOn("2026-12-10", saved).targets, {});
  assert.equal(goalsOn("2026-12-10", saved).limits.SGD, 1800);
  assert.deepEqual(goalsOn("2026-12-09", saved).targets, {});
  assert.equal(goalsOn("2026-12-11", saved).targets.energy, 2100);
  // A cash limit changed after the clear doesn't bring the targets back.
  const later = from("2026-12-10", {}, 2000);
  const history = [{ ...cleared, day: "2026-12-08" }, later, saved[1]!];
  assert.deepEqual(goalsOn("2026-12-10", history).targets, {});
});
