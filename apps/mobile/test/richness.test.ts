import assert from "node:assert/strict";
import test from "node:test";
import type { Food } from "@diary/core";
import { estimate } from "../src/features/catalogue/recipes";
import {
  carriers,
  enrich,
  richnessTitle,
} from "../src/features/capture/estimation/richness";

const food = (name: string, values: Food["values"] = {}): Food => ({
  name,
  basis: 100,
  amount: 100,
  values,
});
const of = (...plate: [name: string, detail?: string][]) =>
  carriers(plate.map(([name, detail]) => ({ food: food(name), detail })));

test("only foods cooked with oil or gravy carry it", () => {
  assert.deepEqual(
    of(
      ["White rice", "Steamed"],
      ["Fried chicken", "Seasoned and fried"],
      ["Rendang daging"],
      ["Tofu puff", "In curry broth"],
      ["Cucumber", "Raw slices"],
      ["Chips", "Air fried"],
      ["Peanuts", "Fried peanuts"],
      ["Tauhu", "With chilli sauce"],
    ),
    [
      undefined,
      "oil",
      "gravy",
      "gravy",
      undefined,
      undefined,
      undefined,
      undefined,
    ],
  );
  assert.deepEqual(of(["Clear soup"], ["Soy sauce"], ["Banana"]), [
    undefined,
    undefined,
    undefined,
  ]);
});

test("oil or gravy listed by itself is not counted twice", () => {
  assert.deepEqual(of(["Fried rice"], ["Cooking oil"], ["Rendang"]), [
    undefined,
    "own oil",
    undefined,
  ]);
  // Sambal says nothing about the oil in the chicken.
  assert.deepEqual(of(["Coconut rice"], ["Fried chicken"], ["Sambal"]), [
    undefined,
    "oil",
    "own gravy",
  ]);
});

test("an offline recipe changes in its own oil and gravy", () => {
  const found = (dish: string) => {
    const foods = estimate(dish, []);
    const all = carriers(foods.map((food) => ({ food })));
    return foods.flatMap((f, i) => (all[i] ? [f.name + ": " + all[i]] : []));
  };
  assert.deepEqual(found("char kway teow"), ["Oil, canola: own oil"]);
  assert.deepEqual(found("chicken curry"), [
    "Curry gravy: own gravy",
    "Oil, canola: own oil",
  ]);
  // The fish and chicken here must not shrink with their sauce.
  assert.deepEqual(of(["Sardines in oil"], ["Chicken in curry sauce"]), [
    undefined,
    "gravy",
  ]);
});

test("packaged, saved and chosen foods stay as they are", () => {
  const fried = food("Fried noodles");
  assert.deepEqual(
    carriers([
      { food: { ...fried, barcode: "9556001000000" } },
      { food: { ...fried, batch: true } },
      { food: fried, detail: "Saved recipe" },
      { food: fried, fixed: true },
    ]),
    [undefined, undefined, undefined, undefined],
  );
});

test("the choice is named after what is on the plate", () => {
  assert.equal(richnessTitle(["oil", "own gravy"]), "Oil and gravy");
  assert.equal(richnessTitle(["own oil", undefined]), "Oil");
  assert.equal(richnessTitle(["gravy"]), "Gravy");
  assert.equal(richnessTitle([undefined]), undefined);
});

test("fat, its calories and the salt in gravy change together", () => {
  const curry = {
    ...food("Curry", {
      energy: 150,
      protein: 10,
      fat: 10,
      saturatedFat: 4,
      sodium: 400,
    }),
    source: { id: "1", revision: "1", license: "CC0", dataset: "Test" },
  };
  const extra = enrich(curry, "gravy", "extra");
  assert.deepEqual(extra.values, {
    energy: 177,
    protein: 10,
    fat: 13,
    saturatedFat: 5.2,
    sodium: 520,
  });
  assert.equal(extra.source, undefined);
  assert.equal(enrich(curry, "oil", "less").values.sodium, 400);
  assert.equal(enrich(curry, "oil", "less").values.energy, 127.5);
  assert.equal(enrich(curry, "gravy", "normal"), curry);
  // More than 100 g of nutrients in 100 g of food cannot be right.
  const crisps = food("Fried shallots", { fat: 60, protein: 15, carbs: 20 });
  assert.equal(enrich(crisps, "oil", "extra"), crisps);
});
