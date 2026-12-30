import { readable, type Food, type Order } from "@diary/core";

function normalized(text: string) {
  return readable(text.trim()).toLowerCase().replace(/\s+/g, " ");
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

export type PreviousPlate = { caption?: string; items: Food[] };
// Only current-diary, distinct photo entries, newest first. Never carry nutrition
// or prices forward. Disagreement between recent servings suppresses the offer.
export function usualAmounts(
  dish: string,
  foods: Food[],
  history: PreviousPlate[],
) {
  const title = normalized(dish);
  if (
    !title ||
    !foods.length ||
    foods.some((f) => f.batch || f.barcode) ||
    new Set(foods.map(key)).size !== foods.length
  )
    return;
  const samples: number[][] = [];
  for (const meal of history) {
    if (
      normalized(meal.caption ?? "") !== title ||
      meal.items.length !== foods.length ||
      meal.items.some((f) => f.batch || f.barcode)
    )
      continue;
    const byKey = new Map(meal.items.map((f) => [key(f), f.amount]));
    if (!foods.every((f) => byKey.has(key(f)))) continue;
    samples.push(foods.map((f) => byKey.get(key(f))!));
    if (samples.length === 3) break;
  }
  if (samples.length < 2) return;
  const grams: number[] = [];
  for (const [i, f] of foods.entries()) {
    const values = samples.map((s) => s[i]!).sort((a, b) => a - b);
    const low = values[0]!,
      high = values[values.length - 1]!;
    if (
      high > low * 1.15 ||
      low < f.amount * 0.65 ||
      high > f.amount * 1.5 ||
      high > 10000
    )
      return;
    grams.push(
      values.length === 3 ? values[1]! : Math.round((low + high) * 50) / 100,
    );
  }
  if (grams.some((g, i) => Math.abs(g - foods[i]!.amount) >= 1)) return grams;
}
