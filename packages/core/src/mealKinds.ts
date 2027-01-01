/** In the order of a day's list. */
export const mealKinds = [
  "breakfast",
  "lunch",
  "dinner",
  "supper",
  "snack",
  "other",
] as const;
export type MealKind = (typeof mealKinds)[number];

/** Shown for every day, even when nothing was logged for them. */
export const mainMeals: readonly MealKind[] = ["breakfast", "lunch", "dinner"];

export const kindNames: Record<MealKind, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  supper: "Supper",
  snack: "Snack",
  other: "Other",
};

/** What a meal logged at this hour most likely is, until someone says. */
export function kindAt(hour: number): MealKind {
  if (hour < 4) return "supper";
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 17) return "snack";
  return hour < 22 ? "dinner" : "supper";
}
