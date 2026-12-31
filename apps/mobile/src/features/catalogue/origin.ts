import type { Food } from "@diary/core";
import { dish } from "./dishes";
import { malaysianFood } from "./malaysian";
import { powder } from "./powders";
import { sameValues } from "./sameValues";
import { studyFood } from "./study";

/**
 * Where the numbers of a food come from, in a few words. Undefined for the
 * person's own foods, which includes any reference whose values were edited.
 */
export function origin(food: Food): string | undefined {
  if (food.barcode || food.batch) return;
  if (food.source) return "USDA, " + food.name;
  const entry = dish(food);
  if (entry)
    return entry.survey
      ? "Similar food from USDA, “" + entry.survey + "”"
      : "Our recipe, from USDA ingredients";
  if (powder(food)) return "Typical of several brands’ labels";
  const plain = food.name.replace(/ \((?:SG study|MyFCD)\)$/, "");
  if (plain === food.name) return;
  const unedited = (reference?: Food) =>
    reference?.name === food.name && sameValues(reference, food);
  if (unedited(studyFood(plain))) return "Singapore study, one sample";
  // The cuts of fried chicken share one entry, so each is found by its name.
  if (unedited(malaysianFood(plain))) return "Malaysian food data";
}
