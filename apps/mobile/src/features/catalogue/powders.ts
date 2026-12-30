import type { Food } from "@diary/core";
import data from "./powders.json";

/**
 * Typical protein powders. Each value is the middle one across the brands in
 * USDA FoodData Central's label data, so it stands in only until someone scans
 * their own tub. See tools/protein-powders.py.
 */
export const powders: Food[] = data.powders.map(({ name, scoop, values }) => ({
  name,
  basis: 100,
  amount: scoop,
  values,
}));

const words: Record<string, string> = {
  "Whey protein powder": "wpc concentrate shake scoop",
  "Whey protein isolate": "powder wpi iso shake scoop",
  "Casein protein powder": "micellar shake scoop",
  "Soy protein powder": "soya vegan isolate shake scoop",
  "Plant protein powder": "vegan vegetarian pea rice shake scoop based",
};
export const powderWords = (food: Food) => words[food.name] ?? "";

/** The label summary behind a food, unless its values have been edited. */
export function powder(food: Pick<Food, "name" | "basis" | "values">) {
  return data.powders.find(
    (p) =>
      p.name === food.name &&
      food.basis === 100 &&
      p.values.protein === food.values.protein &&
      p.values.energy === food.values.energy,
  );
}
