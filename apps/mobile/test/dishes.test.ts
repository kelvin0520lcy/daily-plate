import test from "node:test";
import assert from "node:assert/strict";
import foods from "../src/features/catalogue/usda.json";
import {
  correctQuery,
  dish,
  dishes,
  estimate,
  isReference,
  manualDishes,
  origin,
  scoops,
  search,
  shortName,
  weighing,
} from "../src/features/catalogue/model";
import { keys, scale, totals, type Food } from "@diary/core";
import { malaysianFood } from "../src/features/catalogue/malaysian";
import { riceBowls } from "../src/features/catalogue/riceBowls";
import { powders } from "../src/features/catalogue/powders";
import { studyFood } from "../src/features/catalogue/study";

const first = (query: string) => shortName(search(query)[0]!);

test("everyday foods in Malaysia and Singapore can all be found", () => {
  const everyday = `char siew pau, kaya pau, red bean pau, chicken pau, vegetable pau, mantou,
    siew mai, har gow, xiao long bao, chee cheong fun, dumpling, wonton soup, wantan mee,
    pan mee, yong tau foo, beef rendang, chicken rendang, popiah, nasi briyani, nasi kandar,
    nasi kerabu, nasi dagang, nasi tomato, nasi lemak, roti canai, roti telur, roti john,
    murtabak, tosai, vadai, chapati, tandoori chicken, dhal, fish curry, asam pedas, asam laksa,
    curry laksa, sarawak laksa, curry puff, karipap, mee goreng mamak, maggi goreng, mee sup,
    fish ball noodles, beef noodles, prawn mee, hokkien mee, lor mee, wat tan hor,
    kuey teow soup, kolo mee, bak kut teh, chicken rice, char siew rice, roast pork, congee,
    bubur ayam, chwee kueh, carrot cake, oyster omelette, satay, rojak, pasembur, cendol,
    ais kacang, tau fu fah, youtiao, egg tart, pineapple tart, kuih lapis, onde onde,
    seri muka, apam balik, pisang goreng, keropok lekor, otak otak, ayam percik,
    kangkung belacan, lemang, ketupat, milo, teh tarik, bandung, bubble tea, pizza, burger,
    nuggets, spaghetti bolognese, carbonara, salmon sushi, ramen, udon, kimchi, bibimbap,
    half boiled egg, tuna sandwich, sausage, doughnut, pancake, waffle, chicken chop,
    fish and chips, grilled salmon, tom yam, green curry, pad thai, kung pao chicken,
    steamed egg, economy rice, biscuit, chicken katsu, tonkatsu, japanese curry, katsu curry,
    gyudon, oyakodon, katsudon, tendon, unagi don, salmon don, chirashi, sushi, sashimi,
    onigiri, inari, tonkotsu ramen, miso ramen, curry udon, yaki udon, soba, yakisoba, gyoza,
    takoyaki, okonomiyaki, karaage, yakitori, saba, teriyaki, omurice, sukiyaki, chawanmushi,
    tamagoyaki, natto, miso soup, seaweed salad, mochi, dorayaki, matcha latte`;
  for (const name of everyday.split(/,\s*/)) {
    const query = correctQuery(name.trim());
    assert.ok(search(query).length || manualDishes(query).length, name);
  }
});

test("the same dish turns up however its name is spelt", () => {
  for (const name of [
    "char siew pau",
    "Char Siu Bao",
    "char siu pau",
    "bbq pork bun",
    "叉烧包",
  ])
    assert.equal(first(name), "Char siew pau", name);
  assert.equal(first("siu mai"), "Siew mai");
  assert.equal(first("karipap"), "Curry puff");
  assert.equal(first("kuay tiao soup"), "Kway teow soup");
  assert.equal(first("tosei"), "Thosai");
  assert.equal(correctQuery("rendnag"), "rendang");
  // Half typed words keep finding the food.
  for (const typed of ["char", "char si", "char siew p"])
    assert.ok(
      search(typed).some((food) => food.name === "Char siew pau"),
      typed,
    );
  // Spellings also reach the older recipes.
  assert.ok(manualDishes("wantan mee").length);
  assert.ok(manualDishes("char kuay teow").length);
  assert.ok(search("mi").some((food) => /milk/i.test(food.name)));
});

test("each dish starts at one serving with believable values", () => {
  const names = [...foods.map(shortName), ...dishes.map((d) => d.name)];
  assert.deepEqual(
    names.filter((name, i) => names.indexOf(name) !== i),
    [],
  );
  for (const food of dishes) {
    const entry = dish(food)!;
    assert.equal(food.amount, entry.grams, food.name);
    assert.ok(food.amount >= 10 && food.amount <= 700, food.name);
    assert.deepEqual(estimate(food.name, []), [food], food.name);
    assert.ok(isReference(food));
    assert.ok(!food.source, "older builds reject unknown sources");
    const { energy, protein, fat, carbs, sodium } = food.values;
    assert.ok(sodium !== undefined, food.name);
    if (!/beer|wine/i.test(food.name))
      assert.ok(
        Math.abs(protein! * 4 + carbs! * 4 + fat! * 9 - energy!) <=
          Math.max(15, energy! * 0.12),
        food.name,
      );
  }
});

test("local recipes land near the published figures for the same serving", () => {
  // Malaysian Food Composition Database, kcal in a serving of this many grams.
  for (const [name, grams, kcal] of [
    ["Chicken pau", 85, 203],
    ["Curry puff", 40, 128],
    ["Kuih lapis", 87, 132],
    ["Kuih seri muka", 99, 192],
    ["Kuih ketayap", 65, 140],
    ["Onde onde", 15, 30],
    ["Apam balik", 115, 282],
    ["Roti telur", 135, 356],
    ["Thosai", 80, 147],
    ["Mee goreng mamak", 325, 598],
    ["Mee soup", 563, 383],
    ["Curry laksa", 650, 761],
    ["Mamak rojak", 330, 752],
  ] as const) {
    const food = dishes.find((d) => d.name === name)!;
    const ours = scale({ ...food, amount: grams }).scaled.energy!;
    assert.ok(Math.abs(ours / kcal - 1) < 0.15, name + " " + Math.round(ours));
  }
});

test("Japanese dishes land near what restaurants publish", () => {
  // kcal a serving, from the nutrition lists named in food-database.md. Where
  // two chains publish one, this is the middle.
  const whole = (name: string) =>
    totals(estimate(name, []).map(scale)).energy.value!;
  for (const [name, kcal] of [
    ["gyudon", 683],
    ["butadon", 576],
    ["oyakodon", 634],
    ["katsudon", 826],
    ["tendon", 679],
    ["unadon", 679],
    ["chicken katsu curry", 1118],
    ["tonkatsu curry", 1147],
    ["Udon soup", 309],
    ["Soba soup", 318],
    ["Nabeyaki udon", 633],
    ["Okonomiyaki", 518],
    ["Takoyaki", 64],
  ] as const)
    assert.ok(
      Math.abs(whole(name) / kcal - 1) < 0.15,
      name + " " + Math.round(whole(name)),
    );
});

test("a rice bowl is found by any of its names, with the rice apart", () => {
  const top = (query: string) => manualDishes(correctQuery(query))[0]?.name;
  for (const [query, name] of [
    ["gyu don", "Gyudon"],
    ["Gyudon", "Gyudon"],
    ["beef bowl", "Gyudon"],
    ["牛丼", "Gyudon"],
    ["gyudn", "Gyudon"],
    ["katsu don", "Katsudon"],
    ["katsu curry", "Chicken katsu curry"],
    ["curry katsu", "Chicken katsu curry"],
    ["chicken katsu curry", "Chicken katsu curry"],
    ["japanese curry chicken katsu", "Chicken katsu curry"],
    ["japanese curry", "Japanese curry"],
    ["unagi donburi", "Unadon"],
    ["chirashi sushi", "Kaisendon"],
  ])
    assert.equal(top(query!), name + " (recipe estimate)", query);
  for (const { name, also, rice } of riceBowls) {
    const foods = estimate(name, []);
    assert.equal(foods[0]!.source?.id, "168878", name);
    assert.equal(foods[0]!.amount, rice, name);
    assert.ok(foods.length > 1, name);
    for (const other of also)
      assert.deepEqual(estimate(other, []), foods, other);
  }
  // One bowl has many names but is offered once.
  const names = manualDishes("katsu curry").map((food) => food.name);
  assert.equal(new Set(names).size, names.length);
  // Alone, these mean the food itself.
  for (const query of ["salmon", "beef", "pork", "sushi"])
    assert.deepEqual(manualDishes(query), [], query);
});

test("offline plates include their sauces and salt", async () => {
  const { localPortion } =
    await import("../src/features/capture/estimation/localPortion");
  // Per 100 g. Energy is from the Singapore study, except nasi ayam and mi kari
  // ayam, which use MyFCD. Sodium spans the study, the stalls in PMC9739403 and
  // the dishes tested by KK Women's and Children's Hospital.
  for (const [name, kcal, low, high] of [
    ["Hainanese chicken rice", 189, 155, 299],
    ["Nasi lemak", 188, 116, 322],
    ["Laksa", 153, 239, 307],
    ["Char kway teow", 182, 325, 418],
    ["Nasi ayam", 151, 155, 299],
    ["Mi kari ayam", 129, 200, 337],
  ] as const) {
    const { foods } = localPortion(name, estimate(name, []));
    const sum = totals(foods.map(scale));
    const grams = foods.reduce((all, food) => all + food.amount, 0);
    const energy = (sum.energy.value! / grams) * 100;
    const sodium = (sum.sodium.value! / grams) * 100;
    assert.ok(Math.abs(energy / kcal - 1) < 0.2, name + " " + energy);
    assert.ok(sodium > low * 0.95 && sodium < high * 1.05, name + " " + sodium);
  }
});

test("plain foods come before dishes that only contain them", () => {
  assert.ok(["Boiled egg", "Egg noodles"].includes(first("egg")), first("egg"));
  assert.equal(first("chicken"), "Chicken breast");
  assert.equal(first("tofu"), "Tofu");
});

test("dishes count in servings and say how far to trust them", () => {
  const pau = search("char siew pau")[0]!;
  assert.deepEqual(
    scoops(pau)!.choices.map((c) => [c.label, c.grams]),
    [
      ["½ bun", 50],
      ["1 bun", 100],
      ["1½ buns", 150],
      ["2 buns", 200],
    ],
  );
  assert.match(weighing(pau)!, /Stalls and brands differ/);
  assert.match(
    weighing(search("beef rendang")[0]!)!,
    /typical recipe, mainly braised beef, coconut milk/,
  );
  // Edited values are the person's own.
  assert.equal(
    dish({ ...pau, values: { ...pau.values, energy: 999 } }),
    undefined,
  );
});

test("any edited value makes a reference the person's own, whichever it is", () => {
  const references: Food[] = [
    ...dishes,
    ...powders,
    studyFood("char kway teow")!,
    malaysianFood("chicken satay")!,
  ];
  for (const food of references) {
    assert.ok(origin(food), food.name);
    assert.ok(origin({ ...food, amount: food.amount + 7 }), food.name);
    for (const key of keys) {
      const { [key]: value, ...rest } = food.values;
      const edited =
        value === undefined
          ? { ...rest, [key]: 0 } // Zero is a claim, unlike unknown.
          : { ...rest, [key]: value + 1 };
      const changed = [edited, ...(value === undefined ? [] : [rest])];
      for (const values of changed) {
        const own = { ...food, values };
        assert.equal(origin(own), undefined, food.name + " " + key);
        assert.ok(!isReference(own), food.name + " " + key);
      }
    }
  }
});

test("each dish says whose numbers it uses", () => {
  const from = (name: string) => origin(dishes.find((d) => d.name === name)!);
  assert.equal(from("Char siew pau"), "Similar food from USDA, “Bao bun”");
  assert.equal(from("Lor mee"), "Our recipe, from USDA ingredients");
  assert.equal(
    origin(studyFood("char kway teow")!),
    "Singapore study, one sample",
  );
  assert.match(origin(search("salmon")[0]!)!, /USDA/);
  assert.equal(
    origin({ name: "Toast", basis: 100, amount: 30, values: {} }),
    undefined,
  );
});
