import { approved } from "../../features/catalogue/model";
import { z } from "zod";
import {
  barcodePattern,
  validDay,
  keys,
  currencies,
  scale,
  servings,
  sexes,
  activities,
  aims,
  profileLimits,
  mealKinds,
} from "@diary/core";

const coordinate = z.number().min(0).max(100);
export const photoLabels = z
  .array(
    z.strictObject({
      point: z.strictObject({ x: coordinate, y: coordinate }).nullable(),
      uncertain: z.boolean(),
    }),
  )
  .min(1)
  .max(20);
const day = z.string().refine(validDay);
const id = z.string().trim().min(1).max(128);
const name = z.string().trim().min(1).max(100);
const cents = z.int().min(0).max(999999999);
const amount = z.number().positive().max(1e10);
const nutrient = z.enum(keys);
const values = z
  .partialRecord(nutrient, z.number().min(0).max(1e12))
  .refine((v) => Object.keys(v).length > 0);
const purchase = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("prepaid") }),
  z.strictObject({
    kind: z.literal("estimated"),
    currency: z.enum(currencies),
    cents,
  }),
  z.strictObject({
    kind: z.literal("paid"),
    currency: z.enum(currencies),
    date: day,
    cents,
  }),
]);
const fields = {
  barcode: z.string().regex(barcodePattern).optional(),
  name,
  amount,
  basis: amount,
  values,
  source: z
    .strictObject({
      id,
      revision: day,
      license: z.literal("CC0"),
      dataset: z.literal("USDA SR Legacy 2018"),
    })
    .optional(),
  batch: z.boolean().optional(),
};
const item = z.strictObject(fields).refine((f) => !f.source || approved(f));
const details = {
  purchase: purchase.optional(),
  stall: name.optional(),
  recipe: z.literal(true).optional(),
};
const positive = z.int().positive();
export const orderSchema = z
  .strictObject({
    id,
    version: positive,
    title: name,
    foods: z.array(item).min(1).max(100),
    ...details,
    yieldGrams: amount.optional(),
    portion: amount.optional(),
  })
  .refine((o) => (o.yieldGrams === undefined) === (o.portion === undefined))
  .refine((o) => {
    const list = servings(o);
    list.forEach(scale);
    return list.length === 1 || !list.some((f) => f.batch);
  });
export const goalSchema = z.strictObject({
  day,
  targets: z.partialRecord(nutrient, amount),
  cleared: z.literal(true).optional(),
  limits: z.partialRecord(z.enum(currencies), cents),
  pins: z
    .array(nutrient)
    .max(keys.length)
    .refine((v) => new Set(v).size === v.length),
});
const snapshot = z
  .strictObject({
    ...fields,
    scaled: z.partialRecord(nutrient, z.number().nonnegative()),
  })
  .refine((i) => {
    if (i.source && !approved(i)) return false;
    const expected = scale(i).scaled;
    return keys.every((k) => expected[k] === i.scaled[k]);
  });
export const mealSchema = z
  .strictObject({
    id,
    revision: positive,
    day,
    createdAt: z.iso.datetime(),
    zone: id,
    ...details,
    // Photo captions stay with the photo, outside the records.
    caption: name.optional(),
    kind: z.enum(mealKinds).optional(),
    memory: z
      .union([
        z.literal(true),
        z.strictObject({ served: z.array(item).min(1).max(100) }),
      ])
      .optional(),
    items: z.array(snapshot).min(1).max(100),
  })
  .refine((m) => m.items.length === 1 || !m.items.some((i) => i.batch));
const between = ([min, max]: readonly [number, number]) =>
  z.number().min(min).max(max);
export const profileSchema = z.strictObject({
  birthYear: between(profileLimits.birthYear).int(),
  heightCm: between(profileLimits.heightCm),
  weightKg: between(profileLimits.weightKg),
  sex: z.enum(sexes),
  activity: z.enum(activities),
  aim: z.enum(aims),
  care: z.boolean(),
});
export const backupSchema = z.strictObject({
  version: z.literal(1),
  meals: z.array(mealSchema),
  orders: z.array(orderSchema),
  goals: z.array(goalSchema),
  receipts: z.array(id),
  // Absent in files from Build 33 and earlier, and in plain JSON exports.
  profile: profileSchema.optional(),
});
