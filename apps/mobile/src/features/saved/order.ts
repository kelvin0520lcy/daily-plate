import { readable, type Order } from "@diary/core";
import { shortName } from "../catalogue/model";
import type { Meal } from "../diary/model";

/**
 * Builds the next version of a favourite from a reviewed meal. A batch recipe
 * keeps its ingredient list unless the recipe itself is being edited.
 */
export function orderFromMeal(
  meal: Meal,
  {
    id,
    previous,
    editing,
  }: { id: () => string; previous?: Order; editing: boolean },
): Order {
  const { items, stall, purchase } = meal;
  const recipe = previous?.yieldGrams !== undefined;
  const foods = items.map(({ scaled, ...food }) => food);
  return {
    id: previous?.id ?? id(),
    version: (previous?.version ?? 0) + 1,
    photo: meal.photo,
    title:
      (previous && readable(previous.title)) ??
      (meal.caption && readable(meal.caption)) ??
      items.map(shortName).join(" + ").slice(0, 100),
    stall,
    purchase,
    recipe: meal.recipe,
    foods: recipe && !editing ? previous.foods : foods,
    yieldGrams: previous?.yieldGrams,
    portion: recipe
      ? editing
        ? previous.portion
        : items[0]!.amount
      : undefined,
  };
}
