import test from "node:test";
import assert from "node:assert/strict";
import foods from "../src/features/catalogue/usda.json";
import {
  approved,
  estimate,
  mealTitle,
  search,
} from "../src/features/catalogue/model";
import { scale } from "@diary/core";
test("all 100 reviewed USDA records carry identifiers, usable amounts and source data", () => {
  assert.equal(new Set(foods.map((f) => f.source.id)).size, 100);
  for (const f of foods) {
    assert.ok(approved(f));
    assert.deepEqual(scale(f).scaled, f.values);
  }
  const rice = search("WHITE rice")[0]!;
  assert.equal(rice.source?.id, "168878");
  assert.equal(approved({ ...rice, source: undefined }), false);
  assert.equal(approved({ ...rice, values: { energy: 999 } }), false);
  assert.equal(
    approved({ ...rice, source: { ...rice.source!, license: "private" } }),
    false,
  );
});

test("misspelt dish names still find the dish, partial words are left alone", async () => {
  const { correctQuery, manualDishes, search } =
    await import("../src/features/catalogue/model");
  for (const [typed, meant] of [
    ["chiken rice", "chicken rice"],
    ["Nasi lemka", "nasi lemak"],
    ["hokkein mee", "hokkien mee"],
  ] as const) {
    assert.equal(correctQuery(typed), meant);
    assert.ok(manualDishes(correctQuery(typed)).length, typed);
  }
  for (const typed of [
    "chick",
    "nasi le",
    "mee",
    "tofu",
    "coke",
    "zzzzqqq",
    "",
  ])
    assert.equal(correctQuery(typed), typed);
  assert.equal(search("zzzzqqq").length, 0);
});

test("meal titles drop source tags and shorten long ingredient lists", () => {
  assert.equal(
    mealTitle(estimate("kaya toast", [])),
    "White bread, Butter, Kaya",
  );
  assert.equal(
    mealTitle(estimate("chicken rice", [])),
    "White rice, Chicken breast + 3 more",
  );
});
