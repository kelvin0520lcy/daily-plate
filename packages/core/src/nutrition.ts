export const nutrients = {
  energy: { label: "Energy", unit: "kcal" },
  protein: { label: "Protein", unit: "g" },
  sodium: { label: "Sodium", unit: "mg" },
  carbs: { label: "Carbohydrate", unit: "g" },
  fat: { label: "Fat", unit: "g" },
  fibre: { label: "Fibre", unit: "g" },
  sugar: { label: "Total sugar", unit: "g" },
  saturatedFat: { label: "Saturated fat", unit: "g" },
} as const;
export type Nutrient = keyof typeof nutrients;
export const keys = Object.keys(nutrients) as Nutrient[];
export type Values = Partial<Record<Nutrient, number>>;
// Both quantities are edible grams. An absent nutrient is unknown, even when others are measured.
export const barcodePattern = /^(?:\d{8}|\d{12,14})$/;
/** A 12 digit UPC and the same number with a leading zero are one product. */
export function sameBarcodes(code: string) {
  if (code.length === 12) return [code, "0" + code];
  if (code.length === 13 && code[0] === "0") return [code, code.slice(1)];
  return [code];
}
export interface Food {
  barcode?: string;
  source?: { id: string; revision: string; license: string; dataset: string };
  batch?: boolean;
  name: string;
  basis: number;
  amount: number;
  values: Values;
}
export interface Snapshot extends Food {
  scaled: Values;
}
export function scale(food: Food): Snapshot {
  const { amount, basis, values } = food;
  const name = food.name.trim();
  if (food.barcode !== undefined && !barcodePattern.test(food.barcode))
    throw Error("Enter an 8, 12, 13 or 14 digit barcode.");
  if (!name || name.length > 100) throw new Error("Enter a food name.");
  if (![amount, basis].every((v) => Number.isFinite(v) && v > 0))
    throw new Error("Enter positive gram amounts.");
  const scaled: Values = {};
  for (const key of keys) {
    const n = values[key];
    if (n === undefined) continue;
    const result = n * (amount / basis);
    if (n < 0 || !Number.isFinite(result))
      throw new Error("Check nutrient amounts.");
    scaled[key] = result;
  }
  if (!Object.keys(scaled).length)
    throw new Error("Enter at least one nutrient.");
  return { ...food, name, scaled };
}
type Coverage = { known: number; count: number; value: number | null };
export function totals(items: readonly Pick<Snapshot, "scaled">[]) {
  const result = {} as Record<Nutrient, Coverage>;
  for (const key of keys) {
    let known = 0,
      sum = 0;
    for (const item of items) {
      const n = item.scaled[key];
      if (n !== undefined) {
        known++;
        sum += n;
      }
    }
    result[key] = { known, count: items.length, value: known ? sum : null };
  }
  return result;
}
export function display(value: number | null) {
  return value === null ? "—" : String(Math.round(value * 10) / 10);
}
// Tenths of a calorie or milligram suggest precision an estimate lacks.
// Stored values keep every digit.
export function amount(key: Nutrient, value: number | null) {
  if (value === null || (key !== "energy" && key !== "sodium"))
    return display(value);
  return value > 0 && value < 1
    ? "<1"
    : String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, ",");
}
export function kcalFromKj(kj: number) {
  return kj / 4.184;
}
export function sodiumMg(amount: number, unit: "g" | "mg") {
  return unit === "g" ? amount * 1000 : amount;
}

/** Unsigned user-entered decimal. NaN keeps invalid drafts distinct from zero. */
export function readDecimal(input: string) {
  const text = input.trim().replace(",", ".");
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text)) return NaN;
  const value = Number(text);
  return Number.isFinite(value) ? value : NaN;
}

export function inconsistent({ energy, protein, fat, carbs }: Values) {
  if (energy == null || protein == null || fat == null || carbs == null)
    return false;
  return (
    Math.abs(4 * (protein + carbs) + 9 * fat - energy) >
    Math.max(20, energy * 0.2)
  );
}

// Grams in a printed column cannot exceed its mass. Allow small
// rounding differences in sums and subcomponents on published labels.
export function massError(basis: number, values: Values) {
  if (!(basis > 0)) return;
  for (const key of keys) {
    if (key === "energy") continue;
    const quantity = values[key];
    if (
      quantity != null &&
      quantity > basis * (key === "sodium" ? 1000 : 1) + 1e-8
    )
      return (
        nutrients[key].label +
        " cannot exceed the weight of the " +
        basis +
        " g serving."
      );
  }
  // Food fat provides about 9 kcal/g. Leave room for rounded serving sizes
  // and labels. Carbohydrate may include polyols or non-digestible fibre.
  if (values.energy != null) {
    if (values.energy > 10 * basis + 5)
      return "Calories are too high for this serving. Check grams and use kcal, not kJ.";
    if (
      values.energy === 0 &&
      (values.protein ?? 0) * 4 + (values.fat ?? 0) * 9 > 8
    )
      return "Check zero calories against protein and fat in the same serving.";
  }
  if (values.fat != null && (values.saturatedFat ?? 0) > values.fat + 1)
    return "Saturated fat cannot exceed total fat. Check the label column.";
  if (values.carbs != null && (values.sugar ?? 0) > values.carbs + 1)
    return "Total sugars cannot exceed carbohydrate. Check the label column.";
  const grams = (values.protein ?? 0) + (values.carbs ?? 0) + (values.fat ?? 0);
  if (grams > basis + Math.max(0.5, basis * 0.03))
    return "Protein, carbohydrate and fat together cannot exceed the serving weight.";
}
export function labelWarning(v: Values) {
  if (inconsistent(v))
    return "Check calories against the protein, carbohydrate and fat on the label.";
  if (v.fat != null && (v.saturatedFat ?? 0) > v.fat + 0.5)
    return "Check saturated fat against total fat.";
  if (v.carbs != null && (v.sugar ?? 0) > v.carbs + 0.5)
    return "Check total sugars against carbohydrate.";
}

// Round cumulative shares so hundredths add up to the entered total.
export function distribute(amounts: number[], input: string) {
  const target = Number(input.replace(",", "."));
  if (
    !/^\d+([.,]\d{1,2})?$/.test(input) ||
    !(target > 0 && target <= 10000) ||
    !amounts.length ||
    amounts.some((v) => !(v > 0 && v <= 10000))
  )
    return;
  const total = amounts.reduce((a, b) => a + b, 0);
  let sum = 0,
    previous = 0;
  const weights = amounts.map((v) => {
    sum += v;
    const end = Math.round((target * 100 * sum) / total);
    const weight = (end - previous) / 100;
    previous = end;
    return weight;
  });
  return weights.every((w) => w > 0) ? weights : undefined;
}
