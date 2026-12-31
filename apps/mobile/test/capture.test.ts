import { photoPortion } from "../src/features/capture/estimation/photoPortion";
import {
  packGrams,
  reviewPlate,
} from "../src/features/capture/estimation/checks";
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { example } from "@diary/contracts";
import {
  suggestions,
  timedScan,
  regionalHint,
} from "../src/features/capture/model";
import { localPortion } from "../src/features/capture/estimation/localPortion";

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
});

/** Lets promises settle, then moves the mocked clock. */
async function pass(t: TestContext, ms: number) {
  for (let i = 0; i < 10; i++) await Promise.resolve();
  t.mock.timers.tick(ms);
  for (let i = 0; i < 10; i++) await Promise.resolve();
}
const after = <T>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

test("a slow sign-in renewal leaves the scan its full time", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const controller = new AbortController();
  const scan = Object.assign(() => after(28000, example("plate")), {
    prepare: () => after(9000, undefined),
  });
  const pending = timedScan(scan, "plate", "", controller);
  await pass(t, 9000);
  await pass(t, 28000);
  assert.equal((await pending).mode, "plate");
  assert.equal(controller.signal.aborted, false);
});

test("a reply waiting behind a late timer is still read", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const away = async (answer: Promise<ReturnType<typeof example>>) => {
    const controller = new AbortController();
    const pending = timedScan(() => answer, "plate", "", controller);
    // Android held every timer until the app was opened again.
    await pass(t, 0);
    t.mock.timers.setTime(Date.now() + 60000);
    return { controller, pending };
  };
  let reply = (_: ReturnType<typeof example>) => {};
  const back = await away(new Promise((resolve) => (reply = resolve)));
  await pass(t, 100);
  reply(example("plate"));
  assert.equal((await back.pending).mode, "plate");
  const lost = await away(new Promise(() => {}));
  const late = assert.rejects(lost.pending, /The scan took too long/);
  await pass(t, 0);
  await pass(t, 5000);
  await late;
  assert.equal(lost.controller.signal.aborted, true);
});

test("a scan or renewal that never ends says so and is aborted", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const slow = new AbortController();
  const late = assert.rejects(
    timedScan(() => new Promise(() => {}), "plate", "", slow),
    /Scan: The scan took too long/,
  );
  await pass(t, 32000);
  await late;
  assert.equal(slow.signal.aborted, true);
  let sent = false;
  const offline = new AbortController();
  const scan = Object.assign(
    async () => {
      sent = true;
      return example("plate");
    },
    { prepare: () => new Promise<void>(() => {}) },
  );
  const unreachable = assert.rejects(
    timedScan(scan, "plate", "", offline),
    /reach the scan service/,
  );
  await pass(t, 10000);
  await unreachable;
  assert.equal(sent, false);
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
  const { fraction } =
    await import("../src/features/capture/estimation/measurement");
  assert.deepEqual(fraction([100.01, 100.01], 0.5), [50.01, 50]);
  assert.deepEqual(fraction([2.01], 0.5), [1.01]);
  assert.equal(fraction([0.01, 4], 0.25), undefined);
  assert.equal(fraction([6000], 2), undefined);
});
test("personal portion corrections require one exact dish and ingredient set", async () => {
  const { personalAmounts } =
    await import("../src/features/capture/estimation/personalAmounts");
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
  assert.equal(grams("fried carrot cake"), 321);
  assert.equal(grams("Char kway teow", "one plate"), 392);
  assert.equal(grams("Char kway teow", "small plate"), 370);
  assert.equal(grams("Char kway teow", "one plate, 370 grams"), 370);
  assert.equal(grams("Char kway teow", "1.5 plates"), 370);
  assert.equal(grams("Char kway teow with extra egg"), 370);
});

test("history requires repeated similar matching meals and transfers only amounts", async () => {
  const { usualAmounts } =
    await import("../src/features/capture/estimation/personalAmounts");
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

test("photo label leaders finish at the original point and avoid other labels and markers", async () => {
  const { placeLabels, visiblePoints } =
    await import("../../../eval/legacy-pins/plateLayout");
  const points = [
    { x: 51, y: 22 },
    { x: 80, y: 10 },
    { x: 10, y: 23 },
    { x: 14, y: 65 },
    { x: 80, y: 70 },
    null,
  ];
  for (const side of [280, 360, 640]) {
    const labels = placeLabels(points, side, 108, 48);
    assert.equal(labels.length, points.length);
    for (const a of labels) {
      const p = points[a.index];
      if (p) {
        assert.equal(a.x, (p.x * side) / 100);
        assert.equal(a.y, (p.y * side) / 100);
      }
      assert.ok(
        a.left >= 0 &&
          a.top >= 0 &&
          a.left + 108 <= side &&
          a.top + 48 <= side + 120,
      );
      for (const b of labels)
        if (a !== b)
          assert.ok(
            Math.abs(a.left - b.left) >= 108 || Math.abs(a.top - b.top) >= 48,
          );
      for (const q of points)
        if (q)
          assert.ok(
            (q.x * side) / 100 < a.left ||
              (q.x * side) / 100 > a.left + 108 ||
              (q.y * side) / 100 < a.top ||
              (q.y * side) / 100 > a.top + 48,
          );
    }
  }
  const bad = [
    { x: 0.4, y: 0.5 },
    { x: 60, y: 50 },
    { x: 61, y: 50 },
    { x: 50, y: 72 },
  ];
  assert.deepEqual(
    visiblePoints(bad.map((point, i) => ({ point, uncertain: i === 3 }))),
    [null, bad[1], bad[2], bad[3]],
  );
});

test("local colour check recovers a nearby rice patch but refuses a tomato on a potato", async () => {
  const { checkPoint } = await import("../../../eval/legacy-pins/pointCheck");
  const data = new Uint8Array(100 * 100 * 4);
  for (let i = 0; i < 10000; i++)
    data.set(
      i % 100 >= 40 && i % 100 <= 59
        ? [218, 210, 186, 255]
        : [121, 102, 60, 255],
      4 * i,
    );
  const pixels = { data, width: 100, height: 100 };
  const point = { x: 36, y: 54 };
  const rice = checkPoint("white rice", point, pixels)!;
  assert.ok(rice.x >= 40 && rice.x < 50);
  assert.equal(checkPoint("tomatoes", point, pixels), null);
  assert.equal(checkPoint("white rice", { x: 5, y: 54 }, pixels), null);
  assert.deepEqual(checkPoint("fried chicken", point, pixels), point);
  assert.equal(checkPoint("rice", null, pixels), null);
});
test("every subset of eight model locations fits without lost labels, even on narrow and enlarged displays", async () => {
  const { plateLayout } = await import("../../../eval/legacy-pins/plateLayout");
  for (const [side, scale] of [
    [245, 1],
    [300, 1],
    [350, 1],
    [390, 1.3],
    [320, 2],
    [720, 1],
  ] as const) {
    for (let mask = 0; mask < 256; mask++) {
      const candidates = [
        { x: 1, y: 99 },
        { x: 99, y: 1 },
        { x: 44, y: 54 },
        { x: 45, y: 53 },
        { x: 45, y: 53 },
        { x: 75, y: 73 },
        { x: 99, y: 99 },
        { x: 8, y: 16 },
      ];
      const points = candidates.map((p, i) => (mask & (1 << i) ? p : null));
      const { labels, w, h, height } = plateLayout(points, side, scale);
      assert.equal(new Set(labels.map((l) => l.index)).size, points.length);
      for (const a of labels) {
        assert.ok(
          a.left >= 0 &&
            a.top >= 0 &&
            a.left + w <= side + 0.01 &&
            a.top + h <= height + 0.01,
        );
        for (const b of labels)
          if (a !== b)
            assert.ok(
              Math.abs(a.left - b.left) >= w || Math.abs(a.top - b.top) >= h,
            );
        for (const p of points)
          if (p)
            assert.ok(
              (p.x * side) / 100 < a.left ||
                (p.x * side) / 100 > a.left + w ||
                (p.y * side) / 100 < a.top ||
                (p.y * side) / 100 > a.top + h,
            );
      }
    }
  }
});

test("adjacent sandwich layers keep separate markers and soup garnishes move off tableware", async () => {
  const { checkPoint } = await import("../../../eval/legacy-pins/pointCheck");
  const data = new Uint8Array(100 * 100 * 4);
  for (let i = 0; i < 10000; i++) {
    const y = Math.floor(i / 100);
    data.set(
      y >= 42 && y < 49
        ? [80, 150, 28, 255]
        : y >= 49 && y < 55
          ? [239, 186, 80, 255]
          : [204, 116, 139, 255],
      i * 4,
    );
  }
  const image = { width: 100, height: 100, data };
  const p = { x: 50, y: 50 };
  assert.ok(checkPoint("lettuce", p, image)!.y < 49);
  assert.ok(checkPoint("cheese slice", p, image)!.y >= 49);
  assert.ok(checkPoint("ham", p, image)!.y >= 55);
  assert.ok(checkPoint("herbs", { x: 40, y: 34 }, image)!.y >= 42);
});

test("a badly shifted sandwich uses distinct visible layers, never the same point for all fillings", async () => {
  const { locateFoods } = await import("../../../eval/legacy-pins/locateFoods");
  const data = new Uint8Array(100 * 100 * 4);
  for (let i = 0; i < 10000; i++) {
    const y = Math.floor(i / 100);
    const rgb =
      y >= 21 && y < 38
        ? [237, 212, 177]
        : y >= 42 && y < 49
          ? [112, 157, 27]
          : y >= 50 && y < 56
            ? [232, 172, 64]
            : y >= 58 && y < 67
              ? [202, 127, 130]
              : y >= 69 && y < 74
                ? [195, 45, 20]
                : [81, 53, 21];
    data.set([...rgb, 255], 4 * i);
  }
  const items = [
    "White bread",
    "Sliced ham",
    "Cheese slice",
    "Lettuce",
    "Tomato",
  ].map((name, i) => ({ name, point: { x: 55, y: [57, 77, 69, 62, 73][i]! } }));
  const pixels = { width: 100, height: 100, data };
  const locations = locateFoods(items, pixels);
  for (const [i, [min, max]] of (
    [
      [21, 38],
      [58, 67],
      [50, 56],
      [42, 49],
      [69, 74],
    ] as const
  ).entries()) {
    const p = locations[i];
    assert.ok(p && p.y >= min && p.y < max, items[i]!.name);
  }
  assert.ok(
    locateFoods(items, { ...pixels, data: new Uint8Array(data.length) }).every(
      (p) => !p,
    ),
  );
  assert.deepEqual(
    locateFoods(
      items.map((i) => ({ ...i, point: null })),
      pixels,
    ),
    items.map(() => null),
  );
});

test("absent coordinates cannot be promoted by matching pixels", async () => {
  const { locateFoods } = await import("../../../eval/legacy-pins/locateFoods");
  const data = new Uint8Array(100 * 100 * 4);
  for (let i = 0; i < 10000; i++) data.set([230, 204, 170, 255], i * 4);
  const items = ["bread", "ham", "tomato"].map((name) => ({
    name,
    point: { x: 0, y: 0 },
  }));
  assert.deepEqual(locateFoods(items, { width: 100, height: 100, data }), [
    null,
    null,
    null,
  ]);
});

test("thin, folded ham can be located without shifting to the crust", async () => {
  const { locateFoods } = await import("../../../eval/legacy-pins/locateFoods");
  const data = new Uint8Array(224 * 224 * 4);
  for (let i = 0; i < 224 * 224; i++) {
    const y = Math.floor(i / 224);
    data.set(
      y >= 138 && y <= 143 ? [201, 150, 126, 255] : [129, 62, 29, 255],
      i * 4,
    );
  }
  const items = ["bread", "ham", "cheese"].map((name) => ({
    name,
    point: { x: 52, y: 72 },
  }));
  const pin = locateFoods(items, { width: 224, height: 224, data })[1];
  assert.ok(pin && pin.y >= 62 && pin.y <= 64);
});

test("only explicit whole sandwich pairs justify a count selector", async () => {
  const { sandwichPair } =
    await import("../src/features/capture/estimation/checks");
  for (const text of [
    "2 sandwiches; each standard",
    "Two grilled ham and cheese sandwiches",
    "2 toasted sandwiches, about 1 serving total",
  ])
    assert.ok(sandwichPair(text));
  for (const text of [
    "2 sandwich halves",
    "2 slices of bread",
    "1 or 2 sandwiches",
    "12 sandwiches",
    "2 half sandwiches",
    "2 sandwiches, estimate per sandwich",
    "2 sandwiches cut from one",
    "2 sandwiches or 1",
    "2 sandwiches, one eaten",
    "2 cups rice plus sandwiches",
  ])
    assert.equal(sandwichPair(text), false, text);
});

test("a fried anchovy side stays off rice and the centre of a pin has supporting pixels", async () => {
  const { checkPoint } = await import("../../../eval/legacy-pins/pointCheck");
  const data = new Uint8Array(40000);
  const image = { width: 100, height: 100, data };
  for (let i = 0; i < 10000; i++)
    data.set(i % 100 < 30 ? [141, 71, 34, 255] : [244, 222, 172, 255], 4 * i);
  const name = "Fried peanuts and anchovies";
  assert.ok(checkPoint(name, { x: 34, y: 50 }, image)!.x < 30);
  assert.equal(checkPoint(name, { x: 82, y: 50 }, image), null);
  data.set([0, 0, 0, 255], 4 * 5050);
  assert.notDeepEqual(checkPoint("white rice", { x: 50, y: 50 }, image), {
    x: 50,
    y: 50,
  });
});

test("a thin cheese layer beats a wide brown crust even with jitter in the predicted point", async () => {
  const { locateFoods } = await import("../../../eval/legacy-pins/locateFoods");
  const data = new Uint8Array(224 * 224 * 4);
  for (let i = 0; i < 224 * 224; i++) {
    const y = Math.floor(i / 224);
    data.set(
      y >= 116 && y < 123
        ? [214, 175, 91, 255]
        : y > 145
          ? [208, 143, 80, 255]
          : [55, 47, 27, 255],
      4 * i,
    );
  }
  for (let y = 59; y <= 68; y++) {
    const items = ["bread", "ham", "cheese"].map((name) => ({
      name,
      point: { x: 52, y },
    }));
    const p = locateFoods(items, { width: 224, height: 224, data })[2];
    assert.ok(p && p.y >= 52 && p.y < 55);
  }
});

test("whole-bowl soup volume constrains conflicting weights once and preserves the raw estimate", () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const items = ["Broth", "Egg noodles", "Spring onion"].map((name, i) => ({
    ...base.items[0]!,
    name,
    preparation: "cooked",
    confidence: "medium" as const,
    grams: [310, 255, 15][i]!,
  }));
  const estimate = (
    portion: string,
    dish = "Beef noodle soup",
    rows: typeof base.items = items,
  ) => photoPortion({ ...base, dish, items: rows, portion }, []);
  const revised = estimate(
    "1 medium bowl, about 1.5–2 cups; exact ingredients uncertain.",
  );
  assert.equal(
    revised.foods.reduce((n, f) => n + f.amount, 0),
    496,
  );
  assert.equal(revised.raw[0]?.amount, 310);
  assert.deepEqual(
    revised.foods.map((f) => f.name),
    items.map((f) => f.name),
  );
  assert.match(revised.note ?? "", /whole bowl/i);
  for (const text of [
    "1 bowl, 2 cups of broth",
    "1 bowl, 2 cups noodles",
    "1 bowl, 1–2 cups per serving",
    "1 bowl, 2 cups and a side",
    "2 bowls, about 2 cups",
    "1 bowl, about 2 cups; 620 g net",
    "1 bowl, 2-1 cups",
    "1 bowl, 0 cups",
    "1 bowl, 4 cups",
    "1 bowl, 0.5 cups",
    "1 bowl, 2 cups; 1 cup broth",
    "1 bowl, 2 cups; leftovers",
    "1 bowl, about 2 cups of rice",
  ]) {
    assert.equal(estimate(text).note, undefined, text);
  }
  for (const dish of [
    "Laksa",
    "Soup",
    "Chicken noodle soup with bread",
    "Creamy noodle soup",
  ])
    assert.equal(estimate("1 bowl, 2 cups", dish).note, undefined, dish);
  assert.equal(
    estimate("1 bowl, 2 cups", undefined, items.slice(1)).note,
    undefined,
  );
  assert.equal(
    estimate(
      "1 bowl, 2 cups",
      undefined,
      items.map((f, i) => (i ? f : { ...f, confidence: "low" as const })),
    ).note,
    undefined,
  );
});
