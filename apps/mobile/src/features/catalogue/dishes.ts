import type { Food } from "@diary/core";
import data from "./dishes.json";
import { sameValues } from "./sameValues";

type Dish = {
  name: string;
  words: string;
  /** What one serving is called, such as a bun or a bowl. */
  unit: string;
  grams: number;
  values: Food["values"];
  /** Main ingredients of a recipe. Survey dishes have none. */
  madeOf?: string[];
  /** What USDA's survey calls the food that stands in for this dish. */
  survey?: string;
};
const list: Dish[] = data;

/**
 * Prepared dishes per 100 g, starting at one serving. They come from USDA's
 * survey foods or a recipe of USDA ingredients. See tools/dishes.py.
 */
export const dishes: Food[] = list.map(({ name, grams, values }) => ({
  name,
  basis: 100,
  amount: grams,
  values,
}));

const byName = new Map(list.map((d) => [d.name, d]));
export const dishWords = (food: Food) => byName.get(food.name)?.words ?? "";

/** The entry behind a food, unless its values have been edited. */
export function dish(food: Pick<Food, "name" | "basis" | "values">) {
  const entry = byName.get(food.name);
  if (entry && sameValues({ basis: 100, values: entry.values }, food))
    return entry;
}

const plurals: Record<string, string> = {
  sandwich: "sandwiches",
  glass: "glasses",
};
/** "1 bun", "1½ bowls". */
export function servingLabel(unit: string, n: number) {
  const count = n === 0.5 ? "½" : n === 1.5 ? "1½" : String(n);
  return count + " " + (n > 1 ? (plurals[unit] ?? unit + "s") : unit);
}
