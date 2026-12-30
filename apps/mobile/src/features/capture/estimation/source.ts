import type { Food } from "@diary/core";
import type { Result } from "@diary/contracts";
import { ingredient } from "../../catalogue/model";

type Item = Extract<Result, { mode: "plate" }>["items"][number];
// A positive preparation match avoids interpreting "uncooked" as "cooked"
// or silently replacing rice cooked in stock with a plain reference.
const cooked =
  /^(?:plain |plain, )?(?:cooked|boiled|steamed|plain)(?:,? plain)?$/;
const roasted = /^(?:skinless )?(?:roasted|grilled|baked)(?:,? skinless)?$/;
const plain: Record<string, [number, RegExp]> = {
  "white rice": [168878, cooked],
  "brown rice": [169704, cooked],
  "rice noodles": [168914, cooked],
  quinoa: [168917, cooked],
  "chicken breast": [171477, roasted],
  "chicken thigh": [172388, roasted],
  cucumber: [168409, /^(raw|fresh|sliced|raw with peel)$/],
  "boiled egg": [173424, /^(hard[- ]boiled|boiled)$/],
  "hard-boiled egg": [173424, /^(hard[- ]boiled|boiled)$/],
  prawns: [175180, cooked],
  shrimp: [175180, cooked],
  banana: [173944, /^(raw|fresh|peeled)$/],
  lentils: [172421, /^boiled(?: without salt)?$/],
  "canola oil": [172336, /^(plain|oil|cooking oil)$/],
};
export const miniature = /\b(mini(?:ature)?|fun[- ]size|bite[- ]size[d]?)\b/i;

export function sourceFor(item: Item, personal: Food[], dish: string) {
  const key = item.name.trim().toLowerCase();
  const preparation = item.preparation.trim().toLowerCase();
  const variant = miniature.test(dish) && !miniature.test(key);
  const rule = Object.hasOwn(plain, key) ? plain[key] : undefined;
  if (variant || (rule && !rule[1].test(preparation))) return;
  // A wrapper or sauce can distinguish products with identical short names.
  // No saved identifier has been verified from this photo.
  if (rule || /^(?:plain|raw|steamed|boiled|cooked)$/.test(preparation)) {
    const matches = personal.filter(
      (f) =>
        !f.batch &&
        !f.barcode &&
        !f.source &&
        f.name.trim().toLowerCase() === key,
    );
    if (matches.length === 1)
      return { food: matches[0]!, origin: "Saved recipe" };
  }
  if (rule) return { food: ingredient(rule[0]), origin: "USDA" };
}
