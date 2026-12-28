import { photoPortion } from "../src/features/capture/photoPortion";
import { packGrams, reviewPlate } from "../src/features/capture/review";
import test from "node:test";
import assert from "node:assert/strict";
import { example } from "@diary/contracts";
import {
  suggestions,
  timedScan,
  regionalHint,
} from "../src/features/capture/model";
import { localPortion } from "../src/features/capture/localPortion";

test("personal matches take priority and printed zero stays known", () => {
  const food = {
    name: "White rice",
    basis: 100,
    amount: 70,
    values: { energy: 123 },
  };
  const rows = suggestions(example("plate"), [food]);
  assert.equal(rows[0]!.food.values.energy, 123);
  assert.equal(rows[0]!.food.amount, 180);
  assert.equal(food.amount, 70);
  assert.equal(rows[1]!.food.source?.license, "CC0");
  const label = suggestions(example("label"), [])[0]!.food;
  assert.equal(label.values.sodium, 0);
  assert.equal(label.values.sugar, undefined);
});
test("cancel before send and ignore a late response even if adapter ignores abort", async () => {
  const cancel = new AbortController();
  let called = false;
  const pending = timedScan(
    async () => {
      called = true;
      return example("plate");
    },
    "plate",
    "",
    cancel,
  );
  cancel.abort();
  await assert.rejects(pending);
  assert.equal(called, false);
  const controller = new AbortController();
  await assert.rejects(
    timedScan(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve(example("plate")), 20),
        ),
      "plate",
      "",
      controller,
      2,
    ),
  );
  assert.equal(controller.signal.aborted, true);
});
test("unlisted dishes use editable model estimates without claiming catalogue provenance", () => {
  const result = example("plate");
  if (result.mode !== "plate") throw Error();
  result.items = [
    {
      ...result.items[0]!,
      name: "Tempeh sambal bowl",
      grams: 250,
      kcalPer100: 175,
      proteinPer100: 9,
    },
  ];
  const item = suggestions(result, [])[0]!;
  assert.equal(item.food.source, undefined);
  assert.equal(item.food.amount, 250);
  assert.equal(item.food.values.energy, 175);
  assert.equal(item.food.values.protein, 9);
});
test("generic rice, flavoured rice and fried chicken do not inherit unrelated plain food values", () => {
  const result = example("plate");
  if (result.mode !== "plate") throw Error();
  for (const [name, preparation] of [
    ["rice", "cooked in coconut milk"],
    ["white rice", "fried with egg"],
    ["chicken breast", "breaded and fried"],
    ["Snickers Mini", "wrapped chocolate"],
  ] as const) {
    const item: (typeof result.items)[number] = {
      ...result.items[0]!,
      name,
      preparation,
      grams: 10,
      kcalPer100: 490,
      proteinPer100: 7,
      carbsPer100: 60,
      fatPer100: 25,
    };
    const food: import("@diary/core").Food = suggestions(
      { ...result, items: [item] },
      [],
    )[0]!.food;
    assert.equal(food.name, name);
    assert.equal(food.source, undefined);
    assert.equal(food.values.carbs, 60);
    assert.equal(food.values.fat, 25);
  }
});
test("regional suggestions require multiple clues and do not rename a dish automatically", () => {
  assert.equal(
    regionalHint("Curry noodle soup", ["rice noodles", "coconut curry broth"]),
    "Laksa",
  );
  assert.equal(
    regionalHint("Chicken rice-style plate", [
      "white rice",
      "sambal",
      "anchovies",
      "peanuts",
    ]),
    "Nasi lemak",
  );
  assert.equal(
    regionalHint("Nasi lemak", ["rice", "sambal", "anchovies"]),
    undefined,
  );
  assert.equal(regionalHint("Rice", ["rice", "egg"]), undefined);
});
test("extra nutrients keep milligrams and zero but reject impossible sugar and saturated fat", () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const item = {
    ...base.items[0]!,
    name: "Coconut rice",
    sodiumMgPer100: 210,
    fibrePer100: 1.5,
    sugarPer100: 0,
    saturatedFatPer100: 0.3,
    carbsPer100: 20,
    fatPer100: 1,
  };
  const read = (x: typeof item) =>
    suggestions({ ...base, items: [x] }, [])[0]!.food.values;
  assert.deepEqual(read(item), {
    sodium: 210,
    fibre: 1.5,
    sugar: 0,
    saturatedFat: 0.3,
    carbs: 20,
    fat: 1,
  });
  assert.equal(read({ ...item, sugarPer100: 21 }).sugar, undefined);
  assert.equal(
    read({ ...item, saturatedFatPer100: 3 }).saturatedFat,
    undefined,
  );
});

test("local portions respect image evidence and preserve ingredient proportions", () => {
  const foods = [
    { name: "Rice", basis: 100, amount: 300, values: { energy: 100 } },
    { name: "Chicken", basis: 100, amount: 200, values: { energy: 150 } },
  ];
  const dish = "Hainanese chicken rice";
  const photo = localPortion(dish, foods, "one plate");
  assert.equal(
    photo.foods.reduce((a, f) => a + f.amount, 0),
    478,
  );
  assert.equal(photo.foods[0]?.amount, 286.8);
  assert.equal(localPortion(dish, foods).foods[0]?.amount, 247.2);
  for (const hint of [
    "half plate",
    "small serving",
    "two servings",
    "packaged tray",
    "large bowl",
    "partly eaten",
    "net 500 g",
    "extra rice",
  ])
    assert.deepEqual(localPortion(dish, foods, hint).foods, foods);
  assert.deepEqual(
    localPortion("Chicken rice crackers", foods, "").foods,
    foods,
  );
  assert.deepEqual(
    localPortion(dish, foods.slice(1), "one bite").foods,
    foods.slice(1),
  );
});

test("avoid substitutions across preparations, ambiguous personal records and size variants", () => {
  const plate = example("plate");
  if (plate.mode !== "plate") throw Error();
  const saved = {
    name: "White rice",
    basis: 100,
    amount: 90,
    values: { energy: 121 },
  };
  const resolve = (
    name: string,
    preparation: string,
    personal = [saved],
    dish = "Lunch",
  ) =>
    suggestions(
      {
        ...plate,
        dish,
        items: [{ ...plate.items[0]!, name, preparation, kcalPer100: 186 }],
      },
      personal,
    )[0]!.food;
  for (const prep of [
    "fried with egg",
    "steamed with coconut milk",
    "uncooked",
    "steamed in stock",
    "cooked with ghee",
  ])
    assert.equal(resolve("White rice", prep).values.energy, 186);
  assert.equal(
    resolve("White rice", "steamed", [
      saved,
      { ...saved, values: { energy: 250 } },
    ]).source?.id,
    "168878",
  );
  assert.equal(resolve("brown rice", "boiled").source?.id, "169704");
  assert.equal(resolve("brown rice", "fried").source, undefined);
  assert.equal(
    resolve("Chicken breast", "roasted with skin").source,
    undefined,
  );
  assert.equal(resolve("Quinoa", "boiled").source?.id, "168917");
  assert.equal(resolve("Quinoa", "boiled with butter").source, undefined);
  assert.equal(
    resolve("Bar", "wrapped", [{ ...saved, name: "Bar" }], "Mini Bar").values
      .energy,
    186,
  );
});

test("pack weight needs a single unambiguous net mass and never converts volume", () => {
  for (const text of [
    "100 g per serving",
    "net 30 ml",
    "net 20 g x 2",
    "net wt 15 g, net 24 g",
    "net 1,000 g",
    "net -4 g",
    "net 4 g per serving",
    "net 14 grams, two packs",
  ])
    assert.equal(packGrams(text), undefined, text);
  assert.equal(packGrams("One bar · net weight 12.5 g"), 12.5);
});
test("mixed dishes flag duplicated oil and inconsistent macros without changing the ingredients", () => {
  const oil = {
    name: "Cooking oil",
    amount: 10,
    basis: 100,
    values: { energy: 35, protein: 0, carbs: 0, fat: 100 },
  };
  const list = [oil, { ...oil, name: " cooking OIL " }];
  assert.match(reviewPlate(list, "Pasta").join(" "), /counted twice/);
  assert.match(reviewPlate(list, "Pasta").join(" "), /calories/);
  assert.equal(oil.values.energy, 35);
  assert.deepEqual(
    reviewPlate([{ ...oil, values: { energy: 900, fat: 100 } }], "Pasta"),
    [],
  );
});

test("whole dish with separate components needs review before applying a typical serving", () => {
  const foods = ["Nasi lemak", "Egg"].map((name) => ({
    name,
    amount: 180,
    basis: 100,
    values: { energy: 140 },
  }));
  assert.match(reviewPlate(foods, "Nasi lemak").join(" "), /whole dish/);
  assert.equal(localPortion("Nasi lemak", foods, "one plate").foods, foods);
  assert.deepEqual(reviewPlate(foods.slice(0, 1), "Nasi lemak"), []);
  assert.match(
    reviewPlate(
      [{ ...foods[0]!, name: "Egg", amount: 250 }],
      "Boiled egg",
    ).join(" "),
    /egg count/,
  );
});

test("one named rice measure adjusts just the rice and remains reversible", () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const rice = {
    ...base.items[0]!,
    preparation: "cooked, plain",
    confidence: "high" as const,
    grams: 195,
    kcalPer100: 135,
  };
  const plate = {
    ...base,
    dish: "Chicken rice",
    items: [rice, base.items[1]!],
  };
  const check = (portion: string) => photoPortion({ ...plate, portion }, []);
  const { foods, raw, note } = check(
    "About 1 cup cooked rice and roast chicken",
  );
  assert.deepEqual(
    foods.map((x) => x.amount),
    [158, 100],
  );
  assert.equal(raw[0]?.amount, 195);
  assert.match(note ?? "", /158 g/);
  for (const text of [
    "½ cup of sauce",
    "1 cup",
    "1–2 cups rice",
    "1 to 2 cups rice",
    "1 1/2 cups rice",
    "1/2 cup rice or 1 cup rice",
    "1 cup rice noodles",
    "net 200g, 1 cup rice",
    "1 cup rice and beans",
    "1 cup fried rice",
  ])
    assert.equal(check(text).foods[0]?.amount, 195, text);
  const result = photoPortion(
    {
      ...plate,
      portion: "1 cup rice",
      items: [{ ...rice, confidence: "low" }],
    },
    [],
  );
  assert.equal(result.foods[0]?.amount, 195);
});
test("cup cues skip unsupported preparation, batches, and implausible adjustments", () => {
  const b = example("plate");
  if (b.mode !== "plate") throw Error();
  const resolve = (
    name: string,
    preparation: string,
    grams: number,
    portion: string,
  ) =>
    photoPortion(
      {
        ...b,
        portion,
        items: [
          {
            ...b.items[0]!,
            name,
            preparation,
            grams,
            confidence: "high",
            kcalPer100: 100,
          },
        ],
      },
      [],
    ).foods[0]!.amount;
  assert.equal(
    resolve("Scrambled eggs", "scrambled", 90, "roughly 1/2 cup or 90 g total"),
    110,
  );
  assert.equal(
    resolve("White rice", "cooked plain", 65, "1/3 cup cooked rice"),
    52.67,
  );
  assert.equal(
    resolve("White rice", "steamed", 120, "2/3 cup cooked rice"),
    105.33,
  );
  assert.equal(
    resolve("White rice", "steamed", 120, "¾ cup cooked rice or noodles"),
    120,
  );
  assert.equal(
    resolve("White rice", "steamed", 120, "0.75 cup cooked rice"),
    118.5,
  );
  assert.equal(
    resolve("White rice", "steamed", 120, "1 cup rice porridge"),
    120,
  );
  assert.equal(resolve("White rice", "fried", 155, "1 cup rice"), 155);
  assert.equal(resolve("White rice", "steamed", 20, "1 cup rice"), 20);
  assert.equal(
    resolve("White rice", "steamed", 135, "1 cup rice noodles"),
    135,
  );
  assert.equal(resolve("White rice", "steamed", 135, "1 cup of curry"), 135);
});

test("fractional portions conserve total grams and never generate invalid decimals", async () => {
  const { fraction } = await import("../src/features/capture/measurement");
  assert.deepEqual(fraction([100.01, 100.01], 0.5), [50.01, 50]);
  assert.deepEqual(fraction([2.01], 0.5), [1.01]);
  assert.equal(fraction([0.01, 4], 0.25), undefined);
  assert.equal(fraction([6000], 2), undefined);
});
test("personal portion corrections require one exact dish and ingredient set", async () => {
  const { personalAmounts } =
    await import("../src/features/capture/personalAmounts");
  const foods = [
    { name: "Rice", amount: 150, basis: 100, values: { energy: 130 } },
    { name: "Roast chicken", amount: 100, basis: 100, values: { energy: 200 } },
  ];
  const order = {
    id: "a",
    version: 2,
    title: "Chicken rice",
    foods: [foods[1]!, { ...foods[0]!, amount: 180 }],
  };
  const check = (list = foods, orders = [order]) =>
    personalAmounts("  CHICKEN   rice ", list, orders);
  assert.deepEqual(check(), [180, 100]);
  assert.equal(check(foods, [order, order]), undefined);
  assert.equal(check(foods.slice(1)), undefined);
  assert.equal(check([foods[1]!, foods[1]!]), undefined);
  assert.equal(check([{ ...foods[0]!, amount: 30 }, foods[1]!]), undefined);
  assert.equal(
    check(foods, [{ ...order, title: "Fried chicken rice" }]),
    undefined,
  );
  assert.equal(foods[0]?.amount, 150);
});

test("bounded spoon evidence updates only the named ingredient and leaves ambiguous photos alone", () => {
  const plate = example("plate");
  if (plate.mode !== "plate") throw Error();
  const oil = {
    ...plate.items[0]!,
    name: "Canola oil",
    preparation: "cooking oil",
    grams: 12,
    confidence: "high" as const,
  };
  const soy = { ...oil, name: "Soy sauce", preparation: "plain", grams: 8 };
  const check = (portion: string, items: typeof plate.items = [oil, soy]) =>
    photoPortion({ ...plate, dish: "Fried rice", portion, items }, []);
  assert.deepEqual(
    check("2 tsp canola oil and 1 tsp soy sauce").foods.map((f) => f.amount),
    [9, 6],
  );
  assert.equal(check("1 tablespoon of canola oil").foods[0]?.amount, 14);
  for (const text of [
    "1-2 tsp canola oil",
    "1 or 2 tsp canola oil",
    "1 1/2 tsp canola oil",
    "no more than 1 tbsp canola oil",
    "1 tbsp canola oil per serving",
    "1 tbsp canola oil or butter",
    "1 tsp canola oil",
    "2 tsp dark soy sauce",
    "1 tsp soy sauce mixture",
    "1 tsp soy sauce, 2 tsp soy sauce",
  ])
    assert.deepEqual(
      check(text).foods.map((f) => f.amount),
      [12, 8],
      text,
    );
  assert.equal(check("1 tbsp canola oil", [oil, oil]).foods[0]?.amount, 12);
  assert.equal(
    check("1 tbsp canola oil", [{ ...oil, confidence: "low" }]).foods[0]
      ?.amount,
    12,
  );
  assert.equal(check("1 tbsp canola oil").raw[0]?.amount, 12);
});
test("typical stir-fried plates use multiple measured stalls and preserve size qualifiers", () => {
  const foods = [
    { name: "noodles", amount: 350, basis: 100, values: { energy: 100 } },
    { name: "sauce", amount: 20, basis: 100, values: { energy: 50 } },
  ];
  const grams = (dish: string, description?: string) =>
    localPortion(dish, foods, description).foods.reduce(
      (a, b) => a + b.amount,
      0,
    );
  assert.equal(grams("Char kway teow"), 458);
  assert.equal(grams("fried carrot cake"), 310);
  assert.equal(grams("Char kway teow", "one plate"), 392);
  assert.equal(grams("Char kway teow", "small plate"), 370);
  assert.equal(grams("Char kway teow", "1.5 plates"), 370);
  assert.equal(grams("Char kway teow with extra egg"), 370);
});

test("history requires repeated similar matching meals and transfers only amounts", async () => {
  const { usualAmounts } =
    await import("../src/features/capture/personalAmounts");
  const a = { name: "Rice", amount: 180, basis: 100, values: { energy: 130 } },
    b = { ...a, name: "Chicken", amount: 120 };
  const entry = (amount: number) => ({
    caption: "Chicken rice",
    items: [b, { ...a, amount }],
  });
  const match = (...amounts: number[]) =>
    usualAmounts(" Chicken Rice ", [a, b], amounts.map(entry));
  assert.deepEqual(match(150, 160, 155), [155, 120]);
  assert.equal(match(150), undefined);
  assert.equal(match(120, 180), undefined);
  assert.equal(match(30, 31), undefined);
  assert.equal(match(180, 180), undefined);
  for (const foods of [
    [a, a],
    [a, { ...b, barcode: "012345678905" }],
    [a, { ...b, name: "Pork" }],
  ])
    assert.equal(
      usualAmounts("Chicken rice", foods, [entry(150), entry(160)]),
      undefined,
    );
});

test("plate labels follow positions and every item stays reachable on narrow screens", async () => {
  const { plateLayout } = await import("../src/features/capture/plateLayout");
  const points = [
    { x: 80, y: 80 },
    { x: 5, y: 78 },
    { x: 90, y: 3 },
    { x: 10, y: 9 },
  ];
  assert.deepEqual(
    plateLayout(points, 0, 2).map((row) => row.map((p) => p.index)),
    [
      [3, 2],
      [1, 0],
    ],
  );
  for (const cols of [1, 2, 3])
    for (let n = 1; n <= 8; n++)
      for (let i = 0; i < n; i++) {
        const page = plateLayout(Array(n).fill(null), i, cols);
        assert.ok(page.every((rail) => rail.length <= cols));
        assert.ok(page.flat().some((p) => p.index === i));
      }
});
