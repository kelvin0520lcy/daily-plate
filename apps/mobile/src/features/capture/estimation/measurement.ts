import { distribute } from "@diary/core";
export { inconsistent, distribute } from "@diary/core";
// Counts refer to the same printed column as the nutrient values.
export function pieceWeight(basis: number, count: string, eaten: string) {
  if (
    !/^\d{1,4}$/.test(count) ||
    !/^\d{1,4}$/.test(eaten) ||
    !Number(count) ||
    !Number(eaten)
  )
    return;
  const grams = (basis * Number(eaten)) / Number(count);
  if (grams >= 0.01 && grams <= 10000) return Math.round(grams * 100) / 100;
}

// Round once for the plate, then distribute the hundredths across ingredients.
export function fraction(amounts: number[], factor: number) {
  const units = amounts.reduce((total, v) => total + Math.round(v * 100), 0);
  const target = Math.round(units * factor) / 100;
  return distribute(amounts, String(target));
}
