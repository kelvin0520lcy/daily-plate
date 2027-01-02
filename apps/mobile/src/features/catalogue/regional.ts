import type { Food } from "@diary/core";
import { studyNames, studyName, studyFood } from "./study";
import { malaysianNames, malaysianFood } from "./malaysian";
import { fits, fitting, namesOf } from "./fit";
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
/** Regional servings by any of their names, closest first. */
export function rankedRegional(query: string) {
  const term = oneSpelling(query);
  const exact = regionalFood(query)?.name;
  const fit = fitting(query);
  const found = new Map<string, { food: Food; level: number }>();
  for (const name of regionalNames) {
    if (!term || !oneSpelling(name).includes(term)) continue;
    const level = fit(namesOf(name));
    const food = regionalFood(name);
    if (!food || level >= (found.get(food.name)?.level ?? fits.none)) continue;
    found.set(food.name, {
      food,
      level: food.name === exact ? fits.exact : level,
    });
  }
  return [...found.values()].sort((a, b) => a.level - b.level).slice(0, 4);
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
