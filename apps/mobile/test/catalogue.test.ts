import test from "node:test";
import assert from "node:assert/strict";
import foods from "../src/features/catalogue/usda.json";
import {
  approved,
  estimate,
  findFoods,
  isReference,
  manualDishes,
  plainName,
  mealTitle,
  rawOrCooked,
  scoops,
  search,
  shortName,
  weighing,
} from "../src/features/catalogue/model";
import { foodNames } from "../src/features/catalogue/foodNames";
import { dishes } from "../src/features/catalogue/dishes";
import { powders } from "../src/features/catalogue/powders";
import { portionGuide } from "../src/features/capture/estimation/household";
import { scale } from "@diary/core";
test("every reviewed USDA records carry identifiers, usable amounts and source data", () => {
  assert.equal(new Set(foods.map((f) => f.source.id)).size, 246);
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

test("more than one of a food finds the same as one", async () => {
  const { correctQuery, isNamed, manualDishes, search } =
    await import("../src/features/catalogue/model");
  const found = (typed: string) => {
    const query = correctQuery(typed);
    return [...manualDishes(query), ...search(query)].map((food) => food.name);
  };
  for (const [one, many] of [
    ["egg", "eggs"],
    ["boiled egg", "boiled eggs"],
    ["fried egg", "fried eggs"],
    ["banana", "bananas"],
    ["potato", "potatoes"],
    ["strawberry", "strawberries"],
    ["chicken wing", "chicken wings"],
  ] as const) {
    assert.ok(found(one).length, one);
    assert.deepEqual(found(many), found(one), many);
  }
  const first = (typed: string) =>
    search(typed).find((food) => isNamed(food, typed))?.source?.id;
  assert.equal(first("eggs"), "173424");
  assert.equal(first("scrambled eggs"), "172187");
  // The last letter belongs to these, and Malay names have no such form.
  assert.ok(found("hummus").includes("Hummus"));
  assert.ok(found("nasi lemak").length);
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

const names = (query: string) => search(query).map(shortName);

test("every bundled food has one short name of its own", () => {
  const short = foods.map((f) => shortName(f).toLowerCase());
  assert.equal(new Set(short).size, foods.length);
  assert.deepEqual(
    Object.keys(foodNames).sort(),
    foods.map((f) => f.source.id).sort(),
  );
});

test("search puts the food as eaten first and finds everyday words", () => {
  assert.equal(names("chicken breast")[0], "Chicken breast");
  assert.ok(names("chicken breast").includes("Chicken breast, raw"));
  assert.equal(names("raw chicken breast")[0], "Chicken breast, raw");
  assert.equal(names("salmon")[0], "Salmon");
  assert.equal(names("udang")[0], "Prawns");
  assert.ok(names("milo").includes("Chocolate malt powder"));
  assert.equal(names("brinjal")[0], "Eggplant");
  const powder = names("protein powder");
  for (const food of powders) assert.ok(powder.includes(food.name), food.name);
  assert.equal(names("whey isolate")[0], "Whey protein isolate");
  assert.equal(names("pea protein")[0], "Plant protein powder");
  assert.deepEqual(search("  "), []);
});

const listed = (query: string) =>
  findFoods(query).map(({ food }) => plainName(food));

test("named foods come first, then whole words, then parts of words", () => {
  for (const [query, ...start] of [
    ["potato", "Boiled potato"],
    ["potatoes", "Boiled potato"],
    ["apple", "Apple, peeled"],
    ["pisang", "Banana", "Pisang goreng"],
    ["telur", "Boiled egg"],
    ["nasi lemak", "Nasi lemak"],
    ["chicken rice", "Chicken rice"],
    ["laksa", "Laksa"],
    ["miso soup", "Miso soup"],
    ["chicken katsu", "Chicken katsu"],
    ["牛丼", "Gyudon"],
    ["gyu don", "Gyudon"],
    ["char siu bao", "Char siew pau"],
    ["tosei", "Thosai"],
  ])
    assert.deepEqual(listed(query!).slice(0, start.length), start, query);

  const before = (query: string, first: string, second: RegExp) => {
    const names = listed(query);
    const later = names.findIndex((name) => second.test(name));
    assert.ok(later > 0, query + " " + String(second));
    assert.ok(names.indexOf(first) >= 0, query + " " + first);
    assert.ok(names.indexOf(first) < later, query + ": " + names.join(", "));
  };
  // A plain food is ahead of the plates it is part of.
  before("potatoes", "Mashed potato", /^Chapati/);
  before("rice", "Brown rice", /chicken rice/i);
  before("egg", "Fried egg", /thosai/);
  // "Tea" is in "steamed", "don" in "udon", and "ice" in "rice".
  before("tea", "Green tea", /steamed/i);
  before("don", "Gyudon", /^(?:Udon|Doughnut)/);
  before("ice", "Vanilla ice cream", /\brice/i);
  before("mee", "Mee goreng", /^Egg noodles/);
});

test("a name typed in full leaves out names that only contain it", () => {
  assert.deepEqual(listed("boiled eggs"), ["Boiled egg"]);
  assert.deepEqual(listed("apple"), ["Apple, peeled"]);
  // Half a word keeps everything it could become.
  assert.ok(listed("eggp").includes("Eggplant"));
  assert.ok(listed("app").includes("Pineapple"));
  for (const typed of ["pot", "pota"])
    assert.ok(listed(typed).includes("Boiled potato"), typed);
  assert.ok(listed("burger").includes("Hamburger"));
});

test("every food is the first result for its own name", () => {
  const wrong = [...foods, ...dishes]
    .map(plainName)
    .filter((name) => listed(name)[0] !== name);
  assert.deepEqual(wrong, []);
});

test("every nutrient follows the weight of a known food", () => {
  for (const food of [...foods, ...powders])
    for (const amount of [1, 37.5, 250]) {
      const { scaled } = scale({ ...food, amount });
      for (const [key, value] of Object.entries(food.values))
        assert.ok(
          Math.abs(scaled[key as "energy"]! - (value * amount) / 100) < 1e-9,
          food.name + " " + key,
        );
    }
});

test("raw and cooked versions point at each other and differ", () => {
  const breast = search("chicken breast")[0]!;
  const raw = rawOrCooked(breast)!;
  assert.equal(raw.state, "cooked");
  assert.equal(shortName(raw.other), "Chicken breast, raw");
  assert.equal(rawOrCooked(raw.other)!.state, "raw");
  assert.equal(weighing(breast), "These values are for the cooked weight.");
  // Meat loses water and rice takes it up.
  assert.ok(breast.values.protein! > raw.other.values.protein!);
  const rice = search("white rice")[0]!;
  const dry = rawOrCooked(rice)!.other;
  assert.equal(rawOrCooked(dry)!.state, "dry");
  assert.ok(dry.values.energy! > rice.values.energy! * 2);
  let pairs = 0;
  for (const food of foods) {
    const pair = rawOrCooked(food);
    if (!pair) continue;
    pairs++;
    assert.equal(
      rawOrCooked(pair.other)!.other.source!.id,
      food.source.id,
      food.name,
    );
    if (pair.state === "cooked") {
      assert.doesNotMatch(shortName(food), /\b(?:raw|dry|uncooked)\b/);
      assert.doesNotMatch(food.name, /\braw\b|\bdry$/);
    } else {
      assert.match(shortName(food), new RegExp("raw|dry|uncooked"));
      assert.doesNotMatch(food.name, /\bcooked\b/);
    }
  }
  assert.equal(pairs, 74);
  assert.equal(rawOrCooked(search("banana")[0]!), undefined);
});

test("protein powders scoop, warn that brands differ and give way to a label", () => {
  assert.equal(powders.length, 5);
  for (const food of powders) {
    const { protein, carbs, fat, energy } = food.values;
    assert.ok(protein! >= 55 && protein! <= 90, food.name);
    assert.ok(
      Math.abs(4 * (protein! + carbs!) + 9 * fat! - energy!) < energy! * 0.1,
      food.name,
    );
    assert.match(weighing(food)!, /brands.*barcode or label/);
    assert.equal(portionGuide(food)!.choices[1]!.grams, food.amount);
    assert.ok(isReference(food));
    const edited = { ...food, values: { ...food.values, protein: 81 } };
    assert.equal(scoops(edited), undefined);
    assert.equal(isReference(edited), false);
  }
});

test("kopitiam drinks and roti canai can be found and adjusted", () => {
  const kopi = manualDishes("kopi")[0]!;
  assert.deepEqual(kopi.ingredients!.map(shortName), [
    "Black coffee",
    "Condensed milk",
  ]);
  assert.ok(kopi.values.energy! > 95 && kopi.values.energy! < 135);
  assert.ok(manualDishes("kopi o")[0]!.values.energy! < 60);
  assert.ok(manualDishes("teh tarik")[0]!.values.sugar! > 15);
  assert.equal(manualDishes("roti canai")[0]!.amount, 84);
  assert.match(manualDishes("roti canai")[0]!.note!, /curry/);
});
