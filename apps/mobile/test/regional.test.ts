import {
  studyNames,
  studyName,
  studyFood,
} from "../src/features/capture/study";
import { estimate } from "../src/features/capture/estimate";
import { scale } from "@diary/core";
import test from "node:test";
import assert from "node:assert/strict";

test("regional recipes resolve exact names only, across languages and preparation styles", () => {
  assert.equal(new Set(studyNames.map(studyName)).size, 37);
  for (const name of studyNames) {
    const f = studyFood(name)!;
    assert.ok(f.amount > 0 && f.basis === f.amount);
    assert.equal(
      Object.values(f.values).filter((v) => Number.isFinite(v) && v > 0).length,
      5,
    );
    assert.ok(estimate(name, []).length);
    assert.deepEqual(studyFood("  " + name.toUpperCase() + " "), f);
  }
  for (const name of [
    "chicken",
    "fried rice",
    "dosa",
    "lontong",
    "mee siam dry",
    "bakso",
    "laksa crackers",
    "mee rebus with satay",
    "naan",
    "prata",
    "egg",
  ])
    assert.equal(studyFood(name), undefined);
  assert.deepEqual(
    studyFood("叉烧云吞面"),
    studyFood("char siu wonton noodles"),
  );
  assert.notEqual(studyFood("mee soto")!.basis, studyFood("soto ayam")!.basis);
});
test("per-serving sodium and per-100 g macros are scaled once, including pooled amounts", () => {
  for (const [dish, g, na] of [
    ["Mee soto", 281, 798],
    ["mee bandung", 466, 625],
    ["mi bakso", 435, 734],
    ["mee siam", 566, 1156],
    ["mee rebus", 582, 1170],
    ["egg dosa", 325, 888],
  ] as const) {
    const rows = estimate(dish, []);
    assert.equal(rows.length, 1);
    const food = rows[0]!;
    assert.equal(food.amount, g);
    assert.equal(scale({ ...food, amount: g / 2 }).scaled.sodium, na / 2);
  }
  const half = scale({ ...studyFood("mee siam")!, amount: 283 }).scaled;
  assert.ok(Math.abs(half.protein! - 4.9 * 2.83) < 0.01);
  assert.ok(Math.abs(half.energy! - (590 / 4.184) * 2.83) < 0.1);
  const cake = estimate("chai tow kway", [])[0]!;
  assert.equal(cake.basis, 271);
  assert.equal(cake.amount, 321);
  assert.equal(cake.values.sodium, 427);
});
