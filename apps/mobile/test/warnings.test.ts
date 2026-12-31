import test from "node:test";
import assert from "node:assert/strict";
import type { Food } from "@diary/core";
import {
  plateProblems,
  sodiumWarning,
  uncertainRows,
} from "../src/features/capture/estimation/warnings";
import { orderFromMeal } from "../src/features/saved/order";
import type { Meal } from "../src/features/diary/model";

const food = (name: string, amount: number, values: Food["values"]): Food => ({
  name,
  basis: 100,
  amount,
  values,
});

test("an impossible label is reported even while a weight is being typed", () => {
  const label = food("Bar", 0, { protein: 120 });
  const problems = plateProblems([label], "Bar", {
    valid: false,
    localRecipe: false,
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /^Bar: .*Edit the label before saving\.$/);
});

test("sodium warns from half of the limit and names the largest source", () => {
  const plate = [
    food("Soy sauce", 10, { sodium: 6000 }),
    food("Rice", 200, { sodium: 200 }),
  ];
  assert.deepEqual(sodiumWarning(plate, 2100, false), []);
  const [warning] = sodiumWarning(plate, undefined, false);
  assert.match(warning!, /50% of the adult daily limit/);
  assert.match(
    warning!,
    /The largest part comes from the soy sauce \(600 mg\)/,
  );
  assert.deepEqual(uncertainRows([]), []);
});

test("a saved batch keeps its ingredients unless the recipe is edited", () => {
  const previous = {
    id: "soup",
    version: 2,
    title: "Soup",
    foods: [food("Lentils", 300, { energy: 116 })],
    yieldGrams: 900,
    portion: 300,
  };
  const eaten = {
    ...food("Soup", 250, { energy: 40 }),
    batch: true,
    scaled: { energy: 100 },
  };
  const meal = { items: [eaten] } as unknown as Meal;
  const id = () => "new";
  const logged = orderFromMeal(meal, { id, previous, editing: false });
  assert.deepEqual(logged.foods, previous.foods);
  assert.equal(logged.portion, 250);
  assert.equal(logged.version, 3);
  const edited = orderFromMeal(meal, { id, previous, editing: true });
  assert.equal(edited.foods[0]!.name, "Soup");
  assert.equal(edited.portion, 300);
  assert.equal(orderFromMeal(meal, { id, editing: false }).id, "new");
});
