import { test } from "node:test";
import assert from "node:assert/strict";
import { estimate } from "../apps/mobile/src/features/catalogue/recipes.ts";

// Indonesian Ministry of Health, Buku Foto Makanan (2014), F.1–F.5.
// These are edible grams. Use the independent Malaysian serving as the
// generic prediction. A confirmed cut is a lookup and is scored separately.
const plates = [
  ["upper breast", 100],
  ["large breast", 170],
  ["thigh", 100],
  ["drumstick", 70],
  ["wing", 60],
];
const grams = (name) => estimate(name, []).reduce((g, f) => g + f.amount, 0);
test("the generic MyFCD serving reduces average error across five atlas cuts", () => {
  const mae = (prediction) =>
    plates.reduce((s, [, g]) => s + Math.abs(g - prediction), 0) /
    plates.length;
  const previous = mae(145 + 9);
  const current = mae(grams("fried chicken"));
  assert.equal(previous, 60.4);
  assert.equal(current, 30);
  assert.ok(current < previous);
  // Large breasts still need the explicit cut choice.
  assert.equal(170 - grams("ayam goreng"), 80);
});
test("each confirmed cut selects the printed edible weight without a second oil entry", () => {
  for (const [name, g] of plates) {
    const dish = "fried chicken " + name;
    assert.equal(grams(dish), g);
    assert.equal(estimate(dish, []).length, 1);
  }
});
