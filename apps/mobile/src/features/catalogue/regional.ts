import type { Food } from "@diary/core";
import { studyNames, studyName, studyFood } from "./study";
import { malaysianNames, malaysianFood } from "./malaysian";
export { studyName, studyFood } from "./study";
export { malaysianFood, malaysianServing } from "./malaysian";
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
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const found = new Map<string, Food>();
  for (const name of regionalNames) {
    if (!name.includes(term)) continue;
    const food = regionalFood(name);
    if (food) found.set(food.name, food);
  }
  const exact = regionalFood(term);
  return [...found.values()]
    .sort(
      (a, b) => Number(b.name === exact?.name) - Number(a.name === exact?.name),
    )
    .slice(0, 4);
}

// Pooled median for noodles and mean for carrot cake. See eval/stalls.mjs.
export function servingGrams(dish: string) {
  switch (studyName(dish)) {
    case "Char kway teow":
      return 458;
    case "Fried carrot cake":
      return 321;
    default:
      return studyFood(dish)?.basis;
  }
}
