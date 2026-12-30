import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { identify, score, values } from "./photos/grade.mjs";
import { locate } from "./photos/positions.mjs";

const load = (set) =>
  JSON.parse(readFileSync(new URL("photos/" + set + ".json", import.meta.url)));
const plate = (dish, ...items) => ({
  dish,
  items: items.map(([name, grams, kcalPer100, proteinPer100]) => ({
    name,
    grams,
    kcalPer100,
    proteinPer100,
  })),
});

test("photo cases are unique, measured and split for tuning and final scoring", () => {
  const atlas = load("atlas"),
    plates = load("nutrition5k");
  const outlined = load("foodseg");
  const all = [...atlas, ...plates, ...load("malaysian"), ...outlined];
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const c of all) {
    // The Malaysian photos were never weighed. They only test the dish name.
    // The FoodSeg103 photos only test ingredient positions.
    if (!outlined.includes(c))
      assert.ok(c.row === undefined ? c.grams > 0 : c.match, c.id);
    assert.ok(["dev", "held"].includes(c.split), c.id);
  }
  for (const c of atlas) {
    const answer = plate(c.dish);
    assert.equal(identify(answer, c), "match", c.id);
    const [x0, y0, x1, y1] = c.box;
    assert.ok(x0 < x1 && y0 < y1 && x1 <= 640 && y1 <= 458, c.id);
  }
  // Several photos can share an atlas page. Never tune on one and score another.
  const splits = new Map();
  for (const { page, split } of atlas) {
    assert.equal(splits.get(page) ?? split, split, "page " + page);
    splits.set(page, split);
  }
});

test("scores add up components, keep failures and leave unknown nutrients out", () => {
  const cases = [
    { id: "a", grams: 200, energy: 300, protein: 20 },
    { id: "b", grams: 100, energy: 100, protein: 5 },
    { id: "c", grams: 100 },
  ];
  const answers = new Map([
    [
      "a",
      { result: plate("Rice", ["rice", 150, 130, 2], ["egg", 50, 150, 12]) },
    ],
    ["b", { result: plate("Soup", ["soup", 150, null, 4]) }],
    ["c", { result: null }],
  ]);
  assert.deepEqual(values(answers.get("a").result), {
    grams: 200,
    energy: 270,
    protein: 9,
  });
  const report = score(cases, answers);
  assert.equal(report.photos, 3);
  assert.equal(report.answered, 2);
  assert.equal(report.grams.mae, 25);
  assert.equal(report.grams.within20, 1);
  assert.equal(report.energy.n, 1);
  assert.equal(report.energy.bias, -30);
});

test("a generic answer earns partial credit and a wrong dish does not", () => {
  const ref = { match: "tempe", family: "tofu" };
  assert.equal(identify(plate("Fried tempeh"), ref), "match");
  assert.equal(identify(plate("Snack", ["Fried tofu", 50]), ref), "partial");
  assert.equal(identify(plate("Bread"), ref), "miss");
});

test("a position counts only when it sits on the food it names", () => {
  // Rice on the left half, egg on the right half of a 10 by 10 outline.
  const cells = Array.from({ length: 100 }, (_, i) => (i % 10 < 5 ? 66 : 24));
  const at = (name, x) => locate({ name, point: { x, y: 50 } }, cells);
  assert.equal(at("Steamed white rice", 10), "hit");
  assert.equal(at("Boiled egg", 10), "miss");
  assert.equal(at("Boiled egg", 90), "hit");
  assert.equal(at("Rice and egg", 90), "hit");
  assert.equal(at("Sambal", 10), null);
  assert.equal(locate({ name: "Boiled egg", point: null }, cells), "none");
});
