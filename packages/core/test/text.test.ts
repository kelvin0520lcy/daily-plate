import assert from "node:assert/strict";
import test from "node:test";
import { mealNumbers } from "@diary/core";

test("meal numbers name what the label left out", () => {
  assert.equal(mealNumbers(1240, 12.34), "1,240 kcal, 12.3 g protein");
  assert.equal(mealNumbers(100, null), "100 kcal, protein not known");
  assert.equal(mealNumbers(null, 5), "Calories not known, 5 g protein");
  assert.equal(mealNumbers(null, null), "Calories and protein not known");
});
