import type { Food } from "@diary/core";
import { inconsistent } from "./measurement";
import { miniature } from "./source";

// This is model-reported text. Only offer the mass as an explicit user action.
export function packGrams(text: string) {
  if (
    /\b(?:per|each|two|three|multiple|half|partial|possibly|unclear|about|estimated|approx\w*)\b|[×/]|\bx\s*\d|\d\s*x\b/i.test(
      text,
    )
  )
    return;
  if (text.match(/\d+(?:[.,]\d+)?/g)?.length !== 1) return;
  const match =
    /\bnet(?:\s*(?:weight|wt\.?))?\s*:?\s*(\d+(?:[.,]\d{1,2})?)\s*(?:g|grams?)\b/i.exec(
      text,
    );
  const grams = Number(match?.[1]?.replace(",", "."));
  if (grams > 0 && grams <= 10000) return grams;
}

export function includesDish(foods: Food[], dish: string) {
  return (
    foods.length > 1 &&
    foods.some((f) => f.name.trim().toLowerCase() === dish.trim().toLowerCase())
  );
}

export function reviewPlate(foods: Food[], dish: string) {
  const hints: string[] = [];
  const only = foods.length === 1 ? foods[0] : undefined;
  if (
    only &&
    only.amount > 40 &&
    miniature.test(dish + " " + only.name) &&
    /\b(bar|sweet|chocolate|candy|snickers|wafer)\b/i.test(
      dish + " " + only.name,
    )
  )
    hints.push(
      "Check the mini snack size. This may be a full bar or several pieces.",
    );
  if (
    includesDish(foods, dish) ||
    (foods.some((f) =>
      /\bsandwich(?:es)?\b(?!\s+(?:bread|rolls?|buns?)\b)/i.test(f.name),
    ) &&
      foods.some(
        (f) =>
          !/\bsandwich\b/i.test(f.name) &&
          /\b(bread|ham|cheese|toast)\b/i.test(f.name),
      ))
  )
    hints.push(
      "Check the whole dish and its separate ingredients. Remove anything already included.",
    );
  if (
    foods.some(
      (f) =>
        /^(?:(?:fried|boiled|poached|hard-boiled) )?egg$/i.test(
          f.name.trim(),
        ) && f.amount > 110,
    )
  )
    hints.push("Check the egg count. This portion may include several eggs.");
  const names = foods.map((f) => f.name.trim().toLowerCase());
  if (new Set(names).size !== names.length)
    hints.push(
      "Repeated ingredient. Check whether a portion was counted twice.",
    );
  const conflict = foods.find(
    (f) =>
      inconsistent(f.values) ||
      (f.values.protein ?? 0) + (f.values.fat ?? 0) + (f.values.carbs ?? 0) >
        f.basis * 1.03,
  );
  if (conflict)
    hints.push(
      "Check calories and macros for " +
        conflict.name +
        ". The numbers may disagree.",
    );
  return hints;
}

// Only change the unit shown on the existing fraction control. A count
// inferred from a photo must never change the default quantity.
export function sandwichPair(portion: string) {
  return (
    /^\s*(?:two|2)\s+(?:(?:grilled|toasted|ham|cheese|and|chicken|turkey|club|egg|&|small|large)\s+){0,6}sandwiches\b/i.test(
      portion,
    ) &&
    !/\b(?:per|or|half|halves|cut|eaten|leftovers?|only|plus|partial|wedges?|sides?|fries)\b/i.test(
      portion,
    )
  );
}
