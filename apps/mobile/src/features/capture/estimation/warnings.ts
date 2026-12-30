import {
  display,
  type Food,
  massError,
  percentOf,
  scale,
  totals,
} from "@diary/core";
import { recipeNote, shortName } from "../../catalogue/model";
import { reviewPlate } from "./checks";

const adultSodiumLimit = 2000;

/** Conflicts to resolve before trusting the plate or any suggested weight. */
export function plateProblems(
  foods: Food[],
  dish: string,
  { valid, localRecipe }: { valid: boolean; localRecipe: boolean },
) {
  const problems = valid ? reviewPlate(foods, dish) : [];
  const impossible = foods.find((f) => massError(f.basis, f.values));
  if (impossible)
    problems.push(
      impossible.name +
        " · " +
        massError(impossible.basis, impossible.values) +
        " Edit the label before saving.",
    );
  if (localRecipe) problems.push(recipeNote(dish));
  return problems;
}

export function uncertainRows(foods: Food[]) {
  if (!foods.length) return [];
  return [
    "Check " +
      foods.map(shortName).join(", ") +
      " before saving. Identification is uncertain.",
  ];
}

/** Warns once a meal reaches half of the daily limit and names its main source. */
export function sodiumWarning(
  foods: Food[],
  personalLimit: number | undefined,
  usingStudy: boolean,
) {
  const limit =
    personalLimit && personalLimit > 0 ? personalLimit : adultSodiumLimit;
  const known = foods.filter((f) => Object.keys(f.values).length);
  const { sodium } = totals(known.map(scale));
  if ((sodium.value ?? 0) < limit / 2) return [];
  const top = known
    .map((f) => ({ name: shortName(f), mg: scale(f).scaled.sodium ?? 0 }))
    .sort((a, b) => b.mg - a.mg)[0]!;
  return [
    "Estimated sodium · " +
      (sodium.known < foods.length ? "partial · " : "") +
      percentOf(sodium.value!, limit) +
      (personalLimit
        ? "% of your daily limit (" + display(limit) + " mg). "
        : "% of the adult daily limit (2,000 mg). ") +
      (usingStudy
        ? "Scaled from one published serving."
        : "Largest source · " +
          top.name +
          " (" +
          Math.round(top.mg) +
          " mg). Check the portion and preparation."),
  ];
}
