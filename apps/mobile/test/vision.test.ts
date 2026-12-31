import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isReference, estimate, search } from "../src/features/catalogue/model";
test("bundled classifier and labels are aligned to the reviewed release", () => {
  const root = "apps/mobile/modules/plate-vision/android/src/main/assets/";
  const bytes = readFileSync(root + "plate.tflite");
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "03dd6d9129501f97be00775d9e17b5d9ad13be730149352adb8f4ca953b7a650",
  );
  const labels = readFileSync(root + "plate-labels.txt", "utf8")
    .trim()
    .split("\n");
  assert.equal(labels.length, 2024);
  assert.equal(labels[319], "Nasi lemak");
});
test("regional dishes map to editable portions without fabricating nutrients", () => {
  for (const name of [
    "Nasi lemak",
    "Hainanese chicken rice",
    "Fried rice",
    "cai fan",
    "鸡饭",
    "nasi ayam",
    "Char kway teow",
  ]) {
    const foods = estimate(name, []);
    assert.ok(foods.length >= 3, name);
    assert.ok(foods.every((f) => isReference(f) || f.name.endsWith("(MyFCD)")));
  }
  assert.deepEqual(estimate("unknown dish", []), []);
  assert.equal(search("白饭")[0]?.source?.id, "168878");
});
test("personal corrections override default portions without mutating the saved meal", () => {
  const foods = [
    { name: "Rice", basis: 100, amount: 88, values: { energy: 128 } },
  ];
  const result = estimate("Nasi lemak", [
    { title: "Nasi lemak", foods, version: 1, id: "mine" },
  ]);
  assert.equal(result[0]?.amount, 88);
  result[0]!.amount = 44;
  assert.equal(foods[0]!.amount, 88);
});
test("regional names select the same editable portions", () => {
  for (const names of [
    ["fried rice", "nasi goreng", "炒饭"],
    ["laksa", "叻沙"],
    ["roast duck rice", "nasi itik panggang", "烧鸭饭"],
    ["chicken curry", "kari ayam", "咖喱鸡"],
  ]) {
    const base = estimate(names[0]!, []);
    assert.ok(base.length > 1);
    for (const other of names.slice(1))
      assert.deepEqual(estimate(other, []), base);
  }
});

test("a generic name never takes nutrients from the first substring match", () => {
  for (const term of ["egg", "chicken", "rice", "chick", "telur", "面"])
    assert.deepEqual(estimate(term, []), [], term);
  assert.equal(estimate("Boiled egg", [])[0]?.source?.id, "173424");
  assert.equal(estimate("White rice", [])[0]?.source?.id, "168878");
});

test("every bundled ingredient resolves to the original source after choosing its display name", async () => {
  const { shortName, exactIngredient } =
    await import("../src/features/catalogue/model");
  const data = JSON.parse(
    readFileSync("apps/mobile/src/features/catalogue/usda.json", "utf8"),
  ) as ReturnType<typeof search>;
  assert.equal(data.length, 246);
  for (const food of data) {
    const title = shortName(food);
    const choice =
      exactIngredient(title)?.source?.id === food.source?.id
        ? title
        : food.name;
    const selected = estimate(choice, []);
    assert.equal(selected.length, 1, choice);
    assert.equal(selected[0]?.source?.id, food.source?.id, choice);
    assert.deepEqual(selected[0]?.values, food.values, choice);
  }
});

test("manual search resolves every offline dish, including local aliases", async () => {
  const { menu } = await import("../src/features/catalogue/model");
  const { manualDishes } = await import("../src/features/catalogue/recipes");
  for (const name of menu) assert.ok(manualDishes(name).length, name);
  for (const name of ["kaya toast", "nasi ayam", "curry mee"])
    assert.match(manualDishes(name)[0]!.name, /recipe/i);
  assert.equal(manualDishes("laksa").length, 2);
});

test("all 37 Singapore dishes offer equal-weight ingredient and study values wherever they differ", async () => {
  const { manualDishes, studyFood } =
    await import("../src/features/catalogue/model");
  const { studyNames } = await import("../src/features/catalogue/study");
  const { localPortion } =
    await import("../src/features/capture/estimation/localPortion");
  const { scale, totals } = await import("@diary/core");
  const names = new Set(
    studyNames.map((name) => studyFood(name)!.name.split(" (")[0]!),
  );
  assert.equal(names.size, 37);
  let mixed = 0;
  for (const name of names) {
    const result = manualDishes(name);
    const foods = localPortion(name, estimate(name, [])).foods;
    const ref = result.find((f) => f.name === studyFood(name)!.name)!;
    const camera = totals(foods.map(scale));
    assert.ok(
      Math.abs(foods.reduce((sum, f) => sum + f.amount, 0) - ref.amount) < 0.01,
      name,
    );
    const manual =
      foods.length === 1
        ? ref
        : result.find((f) => f.name.endsWith("(recipe estimate)"))!;
    if (foods.length > 1) mixed++;
    const scaled = scale(manual).scaled;
    for (const key of ["energy", "protein", "sodium"] as const)
      assert.equal(scaled[key], camera[key].value, name + " " + key);
  }
  assert.equal(mixed, 5);
});

test("every catalogue term keeps the camera weights, ingredients and missing data in manual search", async () => {
  const { menu, manualDishes, shortName } =
    await import("../src/features/catalogue/model");
  const { localPortion } =
    await import("../src/features/capture/estimation/localPortion");
  assert.ok(menu.length >= 146);
  for (const name of menu) {
    const manual = manualDishes(name)[0]!;
    const actual = localPortion(name, estimate(name, [])).foods;
    assert.deepEqual(manual.ingredients ?? [manual], actual, name);
    if (manual.ingredients) {
      assert.ok(manual.note && manual.weightSource, name);
      for (const key of ["protein", "sodium", "fibre", "sugar"] as const)
        if (actual.some((f) => f.values[key] == null))
          assert.equal(manual.values[key], undefined, name);
    }
  }
  const names = (s: string) => estimate(s, []).map(shortName);
  assert.ok(!names("kaya toast").includes("Boiled egg"));
  assert.ok(names("kaya toast set").includes("Boiled egg"));
  assert.ok(names("kaya toast").includes("Kaya (MyFCD)"));
  assert.notDeepEqual(names("curry mee"), names("laksa"));
  assert.notDeepEqual(names("french toast"), names("kaya toast"));
  assert.equal(manualDishes("nasi ayam")[0]?.amount, 330);
  assert.equal(manualDishes("mi kari ayam")[0]?.amount, 410);
  assert.match(manualDishes("nasi lemak")[0]!.note!, /anchovies/);
  assert.match(manualDishes("curry mee")[0]!.note!, /gravy/);
});
