import {
  inSentence,
  type Food,
  massError,
  percentOf,
  scale,
  totals,
  readable,
  amount,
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
      readable(impossible.name) +
        ": " +
        massError(impossible.basis, impossible.values) +
        " Edit the label before saving.",
    );
  if (localRecipe) problems.push(recipeNote(dish));
  return problems;
}

export function uncertainRows(foods: Food[]) {
  if (!foods.length) return [];
  return [
    "The app isn’t sure about the " +
      foods.map((food) => inSentence(shortName(food))).join(", ") +
      ". Check before saving.",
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
    "This meal has " +
      (sodium.known < foods.length ? "at least " : "about ") +
      amount("sodium", sodium.value) +
      " mg of sodium, which is " +
      percentOf(sodium.value!, limit) +
      "% of " +
      (personalLimit ? "your" : "the adult") +
      " daily limit of " +
      amount("sodium", limit) +
      " mg. " +
      (usingStudy
        ? "Scaled from one published serving."
        : "Most of it comes from the " +
          inSentence(top.name) +
          " (" +
          amount("sodium", top.mg) +
          " mg), so check that portion first."),
  ];
}
