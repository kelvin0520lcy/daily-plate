import { localDay, readable, totals } from "@diary/core";
import { mealTitle } from "../catalogue/model";
import { hourLogged, type Meal } from "./model";

const noon = 11;

/** Whether breakfast is still likely, so that it can be offered again. */
export const isMorning = (now: Date, day: string) =>
  localDay(now) === day && now.getHours() < noon;

/**
 * Up to three breakfasts eaten on at least two of the days given, the most
 * frequent first. Each comes back as it was logged last.
 */
export function usualBreakfasts(days: Meal[][]) {
  const seen = new Map<string, { meal: Meal; days: Set<string> }>();
  for (const meal of days.flat()) {
    const hour = hourLogged(meal);
    if (hour === undefined || hour < 4 || hour >= noon) continue;
    if (totals(meal.items).energy.value === null) continue;
    const name = (
      readable(meal.caption || "") || mealTitle(meal.items)
    ).toLowerCase();
    const entry = seen.get(name) ?? { meal, days: new Set<string>() };
    if (meal.createdAt > entry.meal.createdAt) entry.meal = meal;
    entry.days.add(meal.day);
    seen.set(name, entry);
  }
  return [...seen.values()]
    .filter((entry) => entry.days.size > 1)
    .sort(
      (a, b) =>
        b.days.size - a.days.size ||
        b.meal.createdAt.localeCompare(a.meal.createdAt),
    )
    .slice(0, 3)
    .map(({ meal }) => meal);
}
