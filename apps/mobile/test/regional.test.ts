import { satayOffer } from "../src/features/capture/satay";
import { malaysianFood } from "../src/features/catalogue/model";
import { localPortion } from "../src/features/capture/localPortion";
import { regionalHint } from "../src/features/capture/model";
import {
  studyNames,
  studyName,
  studyFood,
} from "../src/features/catalogue/study";
import { estimate } from "../src/features/capture/estimate";
import { scale, type Food } from "@diary/core";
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

test("counted chicken skewers exclude sauce, rice cake and non-chicken preparations", () => {
  const meat = {
    name: "grilled meat satay",
    amount: 150,
    basis: 100,
    values: { energy: 221 },
  };
  const sauce = { ...meat, name: "peanut sauce", amount: 30 };
  const pick = (text: string, rows: Food[] = [sauce, meat]) =>
    satayOffer("grilled meat satay skewers", text, rows);
  const offer = pick("About 5 skewers, roughly 180 g total including sauce");
  assert.equal(offer?.index, 1);
  assert.equal(offer?.food.amount, 75);
  assert.equal(offer?.food.values.protein, 18.9);
  for (const invalid of [
    "2 to 5 skewers",
    "5-6 sticks",
    "5 skewers or 6",
    "half of 5 skewers",
    "5 large skewers",
    "1.5 sticks",
    "3 sticks each",
    "5 skewers, 3 sticks",
    "5 skewers per pack",
    "5 skewers of beef",
  ])
    assert.equal(pick(invalid), undefined, invalid);
  for (const name of [
    "lamb satay",
    "chicken satay and rice",
    "satay sauce",
    "satay noodles",
    "tofu skewers",
    "satay padang",
  ])
    assert.equal(pick("5 skewers", [{ ...meat, name }]), undefined);
  assert.equal(pick("5 skewers", [meat, meat]), undefined);
  assert.equal(pick("5 skewers", [{ ...meat, barcode: "123" }]), undefined);
  assert.equal(malaysianFood("pisang goreng")?.amount, 65);
  assert.equal(estimate("fried bee hoon", [])[0]?.amount, 170);
});
test("whole-dish photo scaling defers to specific evidence and alternate names", () => {
  const food = {
    name: "rice",
    amount: 210,
    basis: 100,
    values: { energy: 130 },
  };
  const other = { ...food, name: "chicken", amount: 150 };
  const rows = [food, other];
  for (const cue of [
    "one bowl with a side",
    "1.5 servings",
    "3 bowls",
    "two sticks",
    "1 portion each",
    "12 oz",
    "weighed",
    "1 litre",
    "1 plate plus soup",
    "1 plate, 300 ml",
    "1 plate, unclear size",
    "about 1.5 bowls",
    "one and a half",
  ])
    assert.equal(localPortion("海南鸡饭", rows, cue).foods, rows, cue);
  const duplicate = [food, { ...other, name: "Chicken rice" }];
  assert.equal(
    localPortion("海南鸡饭", duplicate, "one plate").foods,
    duplicate,
  );
  assert.equal(
    regionalHint("Noodle soup", [
      "beef meatballs",
      "yellow noodles",
      "clear broth",
    ]),
    "Mee bakso",
  );
  assert.equal(
    regionalHint("Pasta", ["spaghetti", "meatballs", "tomato sauce"]),
    undefined,
  );
  assert.equal(
    regionalHint("Mixed bowl", ["rice cakes", "coconut broth", "vegetables"]),
    "Lontong sayur",
  );
  assert.equal(
    regionalHint("Rice noodles", ["rice noodles", "sambal", "peanuts"]),
    undefined,
  );
});
test("regional spelling variants keep the same offline recipe", () => {
  for (const [left, right] of [
    ["char kway teow", "char koay teow"],
    ["yangzhou fried rice", "扬州炒饭"],
    ["laksa", "katong laksa"],
    ["海南鸡饭", "steamed chicken rice"],
  ] as const) {
    assert.deepEqual(estimate(left, []), estimate(right, []));
  }
});
