import { localDay, type MealKind, readable, totals } from "@diary/core";
import { mealTitle } from "../catalogue/model";
import { kindOf, type Meal } from "./model";

const noon = 11;

/** Whether breakfast is still likely, so that it can be offered again. */
export const isMorning = (now: Date, day: string) =>
  localDay(now) === day && now.getHours() < noon;

export const nameOf = ({ caption, items }: Pick<Meal, "caption" | "items">) =>
  readable(caption || "") || mealTitle(items);

/** Meals with calories under one name, as logged last and on how many days. */
function byName(meals: Meal[]) {
  const seen = new Map<string, { meal: Meal; days: Set<string> }>();
  for (const meal of meals) {
    if (totals(meal.items).energy.value === null) continue;
    const name = nameOf(meal).toLowerCase();
    const entry = seen.get(name) ?? { meal, days: new Set<string>() };
    if (meal.createdAt > entry.meal.createdAt) entry.meal = meal;
    entry.days.add(meal.day);
    seen.set(name, entry);
  }
  return [...seen.values()].sort(
    (a, b) =>
      b.days.size - a.days.size ||
      b.meal.createdAt.localeCompare(a.meal.createdAt),
  );
}

/**
 * Up to three breakfasts eaten on at least two of the days given, the most
 * frequent first. Each comes back as it was logged last.
 */
export function usualBreakfasts(days: Meal[][]) {
  return byName(days.flat().filter((meal) => kindOf(meal) === "breakfast"))
    .filter((entry) => entry.days.size > 1)
    .slice(0, 3)
    .map(({ meal }) => meal);
}

/** Every dish of the days given, those usual for this meal of the day first. */
export function usualMeals(days: Meal[][], kind?: MealKind) {
  const meals = days.flat();
  const fits = byName(meals.filter((meal) => kind && kindOf(meal) === kind));
  const names = new Set(fits.map(({ meal }) => nameOf(meal).toLowerCase()));
  const others = byName(
    meals.filter((meal) => !names.has(nameOf(meal).toLowerCase())),
  );
  return [...fits, ...others].map(({ meal }) => meal);
}
