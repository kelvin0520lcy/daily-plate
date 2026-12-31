import type { Food } from "@diary/core";
import { studyNames, studyName, studyFood } from "./study";
import { malaysianNames, malaysianFood } from "./malaysian";
import { oneSpelling } from "./spellings";
export { studyName, studyFood } from "./study";
export { friedCuts, malaysianFood, malaysianServing } from "./malaysian";
export const regionalNames = [...studyNames, ...malaysianNames];
export function dishKey(name: string) {
  return (
    studyName(name) ?? malaysianFood(name)?.name ?? name.trim().toLowerCase()
  );
}
// The amount served and the study's nutrient basis can differ.
export function regionalFood(name: string): Food | undefined {
  const sample = studyFood(name);
  if (!sample) return malaysianFood(name);
  return { ...sample, amount: servingGrams(name) ?? sample.basis };
}
export function regionalSearch(query: string) {
  const term = oneSpelling(query);
  if (!term) return [];
  const found = new Map<string, Food>();
  for (const name of regionalNames) {
    if (!oneSpelling(name).includes(term)) continue;
    const food = regionalFood(name);
    if (food) found.set(food.name, food);
  }
  const exact = regionalFood(query);
  return [...found.values()]
    .sort(
      (a, b) => Number(b.name === exact?.name) - Number(a.name === exact?.name),
    )
    .slice(0, 4);
}

// Malaysian Ministry of Health, Poster 17. The curry noodle serving
// includes chicken. Do not apply it to generic curry mee or laksa.
function posterWeight(dish: string) {
  switch (dish.trim().toLowerCase()) {
    case "nasi ayam":
      return 330;
    case "mi kari ayam":
    case "mee kari ayam":
    case "chicken curry noodles":
      return 410;
  }
}
export function weightSource(dish: string) {
  if (posterWeight(dish)) return "Malaysian MOH serving";
  const sample = studyFood(dish);
  if (!sample) return "Estimated ingredient weights";
  return servingGrams(dish) === sample.basis
    ? "Singapore sample"
    : "Singapore stall reference";
}
// Pooled median for noodles and mean for carrot cake. See eval/stalls.mjs.
export function servingGrams(dish: string) {
  switch (studyName(dish)) {
    case "Char kway teow":
      return 458;
    case "Fried carrot cake":
      return 321;
    default:
      return posterWeight(dish) ?? studyFood(dish)?.basis;
  }
}
