import {
  readable,
  readDecimal,
  massError,
  labelWarning,
  scale,
  cents,
  estimatePrice,
  keys,
  type Currency,
  type Food,
  type Values,
  type Nutrient,
} from "@diary/core";
import { preview, trustedLabels, type Meal, type Save } from "./model";

export interface Input {
  barcode?: string;
  source?: Food["source"];
  batch?: boolean;
  name: string;
  basis: string;
  amount: string;
  values: Partial<Record<Nutrient, string>>;
}
// Keep full precision in the draft. A long computed decimal only needs
// rounding in the text field, never in storage or scaling.
export function nutrientText(text = "") {
  if (text.length <= 10) return text;
  const n = Number(text);
  if (!Number.isFinite(n) || n === 0 || Math.abs(n) < 0.01) return text;
  return String(Number(n.toFixed(2)));
}
export function foodInput(food: Food): Input {
  return {
    barcode: food.barcode,
    source: food.source,
    batch: food.batch,
    name: readable(food.name),
    basis: String(food.basis),
    amount: food.amount ? String(food.amount) : "",
    values: Object.fromEntries(
      Object.entries(food.values).map(([key, value]) => [key, String(value)]),
    ),
  };
}
export const empty = (): Input => ({
  name: "",
  basis: "100",
  amount: "",
  values: {},
});
export type Draft = Omit<Save, "foods"> & {
  inputs: Input[];
  cost?: string;
  currency?: Currency;
  prepaid?: boolean;
  unknownPrice?: boolean;
  dish?: string;
  originalNames?: string[];
};
export function startDraft(
  day: string,
  uuid: () => string,
  source?: Meal,
  copy = false,
  currency: Currency = "SGD",
): Draft {
  const edit = copy ? undefined : source;
  return {
    id: edit?.id ?? uuid(),
    operation: uuid(),
    revision: edit?.revision ?? 0,
    day,
    originalNames: source?.items.map((item) => readable(item.name)),
    zone: edit?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    createdAt: edit?.createdAt ?? new Date().toISOString(),
    photo: source?.photo,
    labels: source && trustedLabels(source),
    caption: source?.caption,
    stall: source?.stall,
    purchase: source?.purchase,
    cost:
      source?.purchase?.kind === "paid"
        ? (source.purchase.cents / 100).toFixed(2)
        : "",
    currency:
      source?.purchase && source.purchase.kind !== "prepaid"
        ? source.purchase.currency
        : currency,
    unknownPrice: !!source && !source.purchase,
    prepaid: source?.purchase?.kind === "prepaid",
    inputs: source?.items.map(foodInput) ?? [empty()],
  };
}
// Nothing here is worth offering to resume.
export function isBlank(draft: Draft) {
  return (
    draft.revision === 0 &&
    !draft.photo &&
    !draft.cost?.trim() &&
    !draft.stall?.trim() &&
    draft.inputs.every(
      (input) =>
        !input.name.trim() &&
        !input.barcode &&
        !input.amount.trim() &&
        !Object.values(input.values).some((text) => text?.trim()),
    )
  );
}
function decimal(text: string) {
  const value = readDecimal(text);
  if (Number.isNaN(value)) throw Error("Use numbers for grams and nutrients.");
  return value;
}
export function inputCheck(input: Input) {
  const values: Values = {};
  for (const key of keys) {
    const v = readDecimal(input.values[key] ?? "");
    if (Number.isFinite(v)) values[key] = v;
  }
  return massError(readDecimal(input.basis), values) ?? labelWarning(values);
}
function parse(input: Input): Food {
  const values: Values = {};
  for (const key of keys) {
    const text = input.values[key]?.trim();
    if (text) {
      const n = decimal(text);
      if (n > 1e12) throw Error("Check the nutrient amount.");
      values[key] = n;
    }
  }
  if (!input.amount.trim() || !input.basis.trim())
    throw Error("Enter both gram amounts.");
  const basis = decimal(input.basis),
    amount = decimal(input.amount);
  if (!(basis > 0 && amount > 0 && basis <= 1e10 && amount <= 1e10))
    throw Error("Check both gram amounts.");
  const issue = massError(basis, values);
  if (issue) throw Error(issue);
  return {
    barcode: input.barcode,
    source: input.source,
    batch: input.batch,
    name: input.name,
    basis,
    amount,
    values,
  };
}
/** The nutrients in the amount eaten, once both weights are usable. */
export function portionValues(input: Input) {
  try {
    return scale(parse(input)).scaled;
  } catch {
    // Half-typed numbers and unnamed foods have no portion yet.
  }
}
/** The food as entered, for looking up reference notes while it is edited. */
export function inputFood(input: Input) {
  try {
    return parse(input);
  } catch {
    // A missing weight shouldn't hide what is known about the food.
    try {
      return parse({ ...input, amount: "100" });
    } catch {
      return undefined;
    }
  }
}
function sameFoods({ originalNames, inputs }: Draft) {
  return (
    originalNames?.length === inputs.length &&
    inputs.every((v, i) => v.name.trim() === originalNames[i])
  );
}
export function projectedPrice(draft: Draft) {
  const { purchase, inputs, currency, dish } = draft;
  const unchanged = sameFoods(draft);
  if (
    unchanged &&
    purchase?.kind === "estimated" &&
    purchase.currency === currency
  )
    return purchase;
  const energy = inputs.map((input) => portionValues(input)?.energy);
  return estimatePrice(
    [
      unchanged ? (dish ?? draft.caption ?? "") : "",
      ...inputs.map((f) => f.name),
    ],
    currency,
    energy.every((n) => n !== undefined)
      ? energy.reduce((sum, n) => sum + n, 0)
      : undefined,
  );
}

export function review(draft: Draft, today: string) {
  const {
    inputs,
    cost,
    currency,
    prepaid,
    unknownPrice,
    dish,
    originalNames,
    ...metadata
  } = draft;
  if ((metadata.stall?.trim().length ?? 0) > 100)
    throw Error("Keep the stall name within 100 characters.");
  if (inputs.length > 100) throw Error("Use at most 100 foods per meal.");
  const foods = inputs.map((input, i) => {
    try {
      return parse(input);
    } catch (error) {
      throw Error("Food " + (i + 1) + ": " + (error as Error).message);
    }
  });
  const items = preview(metadata.day, foods);
  if (metadata.day > today) throw Error("Choose today or an earlier date.");
  const old = metadata.purchase;
  const purchase: Save["purchase"] = unknownPrice
    ? undefined
    : prepaid
      ? { kind: "prepaid" }
      : cost?.trim()
        ? {
            kind: "paid",
            currency: currency ?? "SGD",
            cents: cents(cost),
            date:
              metadata.revision > 0 &&
              old?.kind === "paid" &&
              old.cents === cents(cost) &&
              old.currency === currency
                ? old.date
                : metadata.day,
          }
        : projectedPrice(draft);
  return {
    command: {
      ...metadata,
      labels: metadata.photo && sameFoods(draft) ? metadata.labels : undefined,
      caption:
        metadata.photo && sameFoods(draft)
          ? (dish || metadata.caption)?.trim().slice(0, 100)
          : undefined,
      foods,
      purchase,
      stall: metadata.stall?.trim() || undefined,
    },
    items,
  };
}
