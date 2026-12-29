import { includesDish } from "./review";
import type { Food } from "@diary/core";
import { distribute } from "./measurement";
import { studyFood, studyName } from "./study";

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
const exceptions =
  /\b(sides?|plus|each|per|weighed|unclear|unknown|sticks?|oz|lbs?|ml|litres?|liters?|pieces?|skewers?|quarter|third|thirds|portions|servings|plates|bowls)\b|[×⅓⅔]|\d\s*(?:oz|lbs?|ml|l)\b/i;
const sizeQualifiers =
  /\b(small|large|extra|mini|half|double|two|multiple|few|partial\w*|leftovers?|share\w*|eaten|bite\w*|pack\w*|wrapper|label\w*|net|tray|box\w*|jumbo|family|less|more)\b|\d+\s*(?:servings|bowls|plates|pieces)|[¼½¾/]/i;

export function localPortion(
  dish: string,
  foods: Food[],
  photoEvidence?: string,
): { foods: Food[]; note?: string } {
  const ref = servingGrams(dish);
  const pooled = ref !== studyFood(dish)?.basis;
  if (!ref || foods.length < 2 || foods.some((f) => f.batch || f.barcode))
    return { foods };
  const raw = foods.reduce((sum, f) => sum + f.amount, 0);
  const cloud = photoEvidence !== undefined;
  if (
    cloud &&
    (includesDish(foods, dish) ||
      foods.some((f) => studyName(f.name) === studyName(dish)) ||
      exceptions.test(photoEvidence) ||
      sizeQualifiers.test(photoEvidence) ||
      /\d\s*(?:kg|g|grams?)\b/i.test(photoEvidence) ||
      raw < ref * 0.7 ||
      raw > ref * 1.3)
  )
    return { foods };
  // Use a light, bounded adjustment. A study sample cannot determine plate size.
  const target = cloud ? Math.round(raw * 0.75 + ref * 0.25) : ref;
  const weights = distribute(
    foods.map((f) => f.amount),
    String(target),
  );
  if (!weights || target === raw) return { foods };
  const reference = pooled ? "Singapore stall reference" : "Singapore sample";
  return {
    foods: foods.map((food, i) => ({ ...food, amount: weights[i]! })),
    note: cloud
      ? "Photo estimate " +
        Math.round(raw) +
        " g · adjusted to " +
        target +
        " g using a " +
        reference +
        " (" +
        ref +
        " g)."
      : "Typical " +
        ref +
        " g serving · " +
        reference +
        ". Adjust for your serving.",
  };
}
