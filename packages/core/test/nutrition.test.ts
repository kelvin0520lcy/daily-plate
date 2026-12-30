import test from "node:test";
import assert from "node:assert/strict";
import {
  massError,
  scale,
  totals,
  kcalFromKj,
  sodiumMg,
  display,
  type Food,
} from "../src";

const label: Food = {
  name: "A",
  basis: 40,
  amount: 60,
  values: { energy: 160, protein: 12 },
};
test("scale edible grams and report partial coverage independently", () => {
  const a = scale(label);
  assert.deepEqual(a.scaled, { energy: 240, protein: 18 });
  const b = scale({
    ...label,
    basis: 1,
    amount: 1,
    values: { energy: 0, protein: 0, sodium: 200 },
  });
  const day = totals([a, b]);
  assert.deepEqual(day.energy, { value: 240, known: 2, count: 2 });
  assert.deepEqual(day.protein, { value: 18, known: 2, count: 2 });
  assert.deepEqual(day.sodium, { value: 200, known: 1, count: 2 });
  assert.deepEqual(totals([]).sodium, { value: null, known: 0, count: 0 });
  assert.equal(totals([a]).sodium.value, null);
  assert.equal(totals([b]).protein.value, 0);
});
test("sum unrounded values and normalise declared units", () => {
  const third = scale({
    ...label,
    amount: 1,
    basis: 3,
    values: { protein: 1 },
  });
  assert.equal(display(third.scaled.protein!), "0.3");
  assert.equal(totals([third, third, third]).protein.value, 1);
  assert.equal(kcalFromKj(418.4).toFixed(2), "100.00");
  assert.equal(sodiumMg(0.2, "g"), 200);
  assert.equal(sodiumMg(200, "mg"), 200);
});
test("reject impossible quantities, missing data and invalid nutrient values", () => {
  for (const invalid of [0, -1, Infinity, NaN]) {
    assert.throws(() => scale({ ...label, basis: invalid }));
    assert.throws(() => scale({ ...label, amount: invalid }));
  }
  for (const invalid of [-1, Infinity, NaN])
    assert.throws(() => scale({ ...label, values: { protein: invalid } }));
  assert.throws(() => scale({ ...label, values: {} }));
  assert.throws(() => scale({ ...label, name: " " }));
  assert.throws(() => scale({ ...label, basis: Number.MIN_VALUE }));
});

test("calorie and subcomponent checks work with incomplete macro labels", () => {
  for (const values of [
    { energy: 4000 },
    { energy: 1190, fat: 32 },
    { energy: 0, protein: 12 },
    { energy: 0, fat: 8 },
    { sugar: 21, carbs: 2 },
    { fat: 1, saturatedFat: 14 },
  ]) {
    assert.ok(massError(40, values));
  }
  for (const values of [
    { energy: 360, fat: 40 },
    { energy: 0, protein: 0.3 },
    { protein: 15 },
    { energy: 22, carbs: 5, sugar: 5.4 },
    { fat: 1, saturatedFat: 1.2 },
  ]) {
    assert.equal(massError(40, values), undefined);
  }
});
