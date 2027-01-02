import test from "node:test";
import assert from "node:assert/strict";
import {
  dish,
  dishes,
  estimate,
  pieceOf,
} from "../src/features/catalogue/model";
import {
  addRecipe,
  foodInput,
  type Input,
  review,
  startDraft,
} from "../src/features/diary/draft";
import { fromMemory, remembering, riceIn } from "../src/features/diary/memory";
import { likelyEnergy, type Meal } from "../src/features/diary/model";
import { usualMeals } from "../src/features/diary/usual";

const day = "2027-01-02";
const input = (name: string, amount = "100"): Input => ({
  name,
  amount,
  basis: "100",
  values: { energy: "200" },
});
const grams = (inputs: Input[]) => inputs.map(({ amount }) => Number(amount));

test("rice is counted apart only where it is served beside other food", () => {
  const beside = (name: string) => riceIn([input("Curry"), input(name)]);
  for (const name of ["White rice", "Steamed white rice", "Coconut rice"])
    assert.equal(beside(name), 1, name);
  for (const name of [
    "Rice noodles",
    "Fried rice",
    "Chicken rice",
    "Steamed chicken rice (SG study)",
    "Rice cakes",
  ])
    assert.equal(beside(name), -1, name);
  assert.equal(riceIn([input("White rice")]), -1);
  for (const dish of ["duck rice", "nasi lemak", "cai fan"])
    assert.equal(riceIn(estimate(dish, []).map(foodInput)), 0, dish);
});

test("size scales the whole dish and rice only itself", () => {
  const inputs = [input("White rice", "200"), input("Katsu", "120")];
  const at = (
    size: "small" | "normal" | "large",
    rice: "none" | "half" | "all",
  ) => grams(fromMemory({ inputs }, { size, rice }).inputs);
  assert.deepEqual(at("normal", "all"), [200, 120]);
  assert.deepEqual(at("large", "half"), [125, 150]);
  assert.deepEqual(at("small", "none"), [90]);
  assert.deepEqual(grams(inputs), [200, 120]);
});

test("a dish keeps its name when its rice was left", () => {
  const rice = estimate("duck rice", [])[0]!;
  const draft = addRecipe(
    { ...startDraft(day, () => "id"), memory: true },
    0,
    [rice, { ...rice, source: undefined, name: "Katsu" }],
    "Katsu don",
  );
  const left = {
    ...draft,
    ...fromMemory(draft, { size: "normal", rice: "none" }),
  };
  const { command } = review(left, day);
  assert.equal(command.caption, "Katsu don");
  assert.equal(command.memory, true);
  assert.equal(command.foods.length, 1);
});

test("the likely range needs every value, and a copy is still a guess", () => {
  const { command, items } = review(
    {
      ...startDraft(day, () => "id"),
      memory: true,
      inputs: [input("A", "400")],
    },
    day,
  );
  assert.equal(likelyEnergy(items), "600 to 1,000 kcal");
  assert.equal(likelyEnergy([...items, { ...items[0]!, scaled: {} }]), "");
  const { foods: _, ...rest } = command;
  const meal: Meal = { ...rest, revision: 1, items };
  assert.equal(startDraft(day, () => "x", meal).memory, true);
  assert.equal(startDraft(day, () => "x", meal, true).memory, true);
});

test("usual dishes start with those of the same meal, each once", () => {
  const meal = (
    id: string,
    caption: string,
    kind: Meal["kind"],
    on: string,
  ) => ({
    id,
    caption,
    kind,
    day: on,
    revision: 1,
    zone: "UTC",
    createdAt: on + "T0" + id + ":00:00.000Z",
    items: review({ ...startDraft(day, () => "id"), inputs: [input("A")] }, day)
      .items,
  });
  const days = [
    [
      meal("1", "Toast", "breakfast", "2027-01-01"),
      meal("2", "Laksa", "lunch", "2027-01-01"),
    ],
    [
      meal("3", "Toast", "breakfast", "2026-12-31"),
      meal("4", "toast", "dinner", "2026-12-31"),
    ],
    [
      meal("5", "Katsu", "lunch", "2026-12-30"),
      meal("6", "Katsu", "lunch", "2026-12-29"),
    ],
  ];
  const ids = (kind?: Meal["kind"]) =>
    usualMeals(days, kind).map(({ id }) => id);
  assert.deepEqual(ids("lunch"), ["5", "2", "1"]);
  assert.deepEqual(ids(), ["1", "5", "2"]);
});

test("every small food is counted, unless it is a whole portion", () => {
  const whole = dishes
    .filter((food) => food.amount <= 60 && !pieceOf(food))
    .map(({ name }) => name);
  assert.deepEqual(whole.sort(), [
    "Corn flakes",
    "Hummus",
    "Kimchi",
    "Natto",
    "Popcorn",
    "Sambal",
    "Tuna mayo",
  ]);
  for (const food of dishes)
    if (pieceOf(food)?.several) assert.ok(dish(food)!.grams <= 60, food.name);
});

test("counted foods ask for a number, and weigh that many", () => {
  const begin = (name: string) =>
    remembering(
      {
        ...startDraft(day, () => "id"),
        inputs: estimate(name, []).map(foodInput),
      },
      false,
    );
  for (const [name, grams] of [
    ["sushi, assorted", 30],
    ["takoyaki", 30],
    ["fried dumpling", 25],
    ["satay ayam", 15],
    ["boiled egg", 50],
  ] as const) {
    const { draft, start } = begin(name);
    assert.equal(start.count, undefined, name);
    const eaten = fromMemory(draft, { ...start, count: 6 });
    assert.deepEqual(
      eaten.inputs.map((one) => Number(one.amount)),
      [grams * 6],
      name,
    );
  }
  assert.equal(begin("roti canai").start.count, 1);
  assert.equal(begin("pisang goreng").start.count, 1);
  assert.equal(begin("duck rice").start.count, undefined);
});

test("a large portion or one without rice never becomes the normal one", () => {
  const first = addRecipe(
    startDraft(day, () => "id"),
    0,
    estimate("duck rice", []),
    "Duck rice",
  );
  const weight = (inputs: Input[]) =>
    grams(inputs).reduce((sum, n) => sum + n, 0);
  const normal = weight(first.inputs);
  let { draft, start } = remembering(first, false);
  for (const rice of ["all", "none", "half", "all"] as const) {
    const portion = fromMemory(
      { inputs: (draft.memory as { served: [] }).served.map(foodInput) },
      { ...start, size: "large", rice },
    );
    const { command, items } = review({ ...draft, ...portion }, day);
    const { foods: _, ...rest } = command;
    const meal: Meal = { ...rest, revision: 1, items };
    assert.equal(meal.caption, "Duck rice");
    ({ draft, start } = remembering(
      startDraft(day, () => "x", meal, true),
      true,
    ));
    assert.equal(weight(draft.inputs), normal);
    assert.equal(riceIn(draft.inputs), 0);
    assert.equal(draft.caption, "Duck rice");
  }
});

test("a counted dish starts with the number eaten last time", () => {
  const [sushi] = estimate("sushi, assorted", []);
  const last = {
    ...startDraft(day, () => "id"),
    inputs: [foodInput({ ...sushi!, amount: 180 })],
  };
  const { draft, start } = remembering(last, true);
  assert.equal(start.count, 6);
  assert.deepEqual(grams(draft.inputs), [180]);
});
