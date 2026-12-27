import type { Food, Order } from "@diary/core";

function normalized(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}
function key(food: Food) {
  return JSON.stringify([normalized(food.name), food.source?.id, food.barcode]);
}

// A saved order is a reference, never evidence of the current plate's weight.
export function personalAmounts(dish: string, foods: Food[], orders: Order[]) {
  const title = normalized(dish);
  if (!title || foods.length < 2 || foods.some((f) => f.batch || f.barcode))
    return;
  const matches = orders.filter((o) => normalized(o.title) === title);
  const order = matches[0];
  if (
    matches.length !== 1 ||
    !order ||
    order.yieldGrams !== undefined ||
    order.foods.length !== foods.length ||
    order.foods.some((f) => f.batch)
  )
    return;
  const saved = new Map(order.foods.map((f) => [key(f), f.amount]));
  if (
    saved.size !== foods.length ||
    new Set(foods.map(key)).size !== foods.length
  )
    return;
  const grams = foods.map((f) => saved.get(key(f)) ?? 0);
  if (
    !grams.every(
      (g, i) =>
        g > 0 &&
        g <= 10000 &&
        g >= foods[i]!.amount * 0.65 &&
        g <= foods[i]!.amount * 1.5,
    ) ||
    !grams.some((g, i) => g !== foods[i]!.amount)
  )
    return;
  return grams;
}
