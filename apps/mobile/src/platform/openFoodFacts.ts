import {
  barcodePattern,
  kcalFromKj,
  massError,
  type Nutrient,
  type Values,
} from "@diary/core";
import type { Product, ProductLookup } from "../features/capture";

const fields = [
  "code",
  "product_name",
  "brands",
  "serving_quantity",
  "serving_quantity_unit",
  "product_quantity_unit",
  "nutriments",
].join(",");
const names: Record<Exclude<Nutrient, "energy" | "sodium">, string> = {
  protein: "proteins",
  carbs: "carbohydrates",
  fat: "fat",
  fibre: "fiber",
  sugar: "sugars",
  saturatedFat: "saturated-fat",
};

function positive(value: unknown) {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined;
}
const tidy = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
const bare = (code: string) => code.replace(/^0+/, "");

/** Volunteers enter these records, so anything implausible counts as missing. */
export function readProduct(
  barcode: string,
  reply: unknown,
): Product | undefined {
  const product = (reply as { product?: Record<string, unknown> } | null)
    ?.product;
  if (!product || bare(String(product.code)) !== bare(barcode)) return;
  const raw = (product.nutriments ?? {}) as Record<string, unknown>;
  const values: Values = {};
  for (const [key, name] of Object.entries(names)) {
    const value = positive(raw[name + "_100g"]);
    // Converted from a serving, these can carry a long tail of digits.
    if (value !== undefined)
      values[key as Nutrient] = Math.round(value * 10) / 10;
  }
  const kj = positive(raw["energy-kj_100g"]);
  const energy =
    positive(raw["energy-kcal_100g"]) ??
    (kj === undefined ? undefined : kcalFromKj(kj));
  if (energy !== undefined) values.energy = Math.round(energy);
  // Published in grams.
  const sodium = positive(raw.sodium_100g);
  if (sodium !== undefined) values.sodium = Math.round(sodium * 1000);
  const title = tidy(product.product_name);
  if (!title || energy === undefined || massError(100, values)) return;
  const brand = tidy(product.brands).split(",")[0]!.trim();
  const name =
    brand && !title.toLowerCase().includes(brand.toLowerCase())
      ? brand + " " + title
      : title;
  const pack = tidy(product.product_quantity_unit).toLowerCase();
  const portion = tidy(product.serving_quantity_unit).toLowerCase() || pack;
  // Turning mL into g needs a density nobody recorded, so a portion counts
  // only in the unit of the label.
  const unit = pack || portion;
  const known = portion === unit && ["g", "ml"].includes(unit);
  const serving = (known && positive(product.serving_quantity)) || 0;
  return {
    barcode,
    name: name.slice(0, 100).trim(),
    basis: 100,
    // Zero leaves the weight for the person to fill in.
    amount: serving <= 1000 ? serving : 0,
    values,
    ...(unit === "ml" && { volume: true as const }),
  };
}

/** Sends the barcode number and nothing about the person or their diary. */
export function openFoodFacts(
  send: typeof fetch,
  timeout = 10000,
): ProductLookup {
  return async (barcode, signal) => {
    if (!barcodePattern.test(barcode)) return;
    const job = new AbortController();
    const stop = () => job.abort();
    if (signal.aborted) stop();
    signal.addEventListener("abort", stop);
    const timer = setTimeout(stop, timeout);
    try {
      const response = await send(
        "https://world.openfoodfacts.org/api/v2/product/" +
          barcode +
          "?fields=" +
          fields,
        {
          // The service asks apps to name themselves.
          headers: { "User-Agent": "NutritionDiary/1.0" },
          credentials: "omit",
          signal: job.signal,
        },
      );
      if (response.status === 404) return;
      if (!response.ok) throw Error("Lookup unavailable");
      return readProduct(barcode, await response.json());
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    }
  };
}
