import { z } from "zod";
import type { Profile } from "@diary/core";
import { backupSchema, photoLabels } from "../storage/schema";
import { writeDetails, type Connection } from "../storage/database";
import { profileStore } from "../storage/records";
import { clearInbox, type Hash } from "../storage/photos";
import { dump } from "./backup";
import type { Contents } from "./portable";

export const digest = z.string().regex(/^[a-f0-9]{64}$/);
const id = z.string().min(1).max(128);
/** The whole diary, with each photo named by digest instead of included. */
export const outlineSchema = z.strictObject({
  format: z.literal(3),
  records: backupSchema,
  meals: z.array(
    z.strictObject({
      meal: id,
      digest,
      caption: z.string().max(100).nullable(),
      labels: photoLabels.optional(),
    }),
  ),
  orders: z.array(z.strictObject({ id, version: z.int().positive(), digest })),
});
export type Outline = z.infer<typeof outlineSchema>;

/** Also puts keys in schema order, so equal diaries serialize identically. */
export function parseOutline(value: unknown): Outline {
  const data = outlineSchema.parse(value);
  const { records } = data;
  const versions = new Map(records.orders.map((o) => [o.id, o.version]));
  const counts = new Map(records.meals.map((m) => [m.id, m.items.length]));
  if (counts.size !== records.meals.length) throw Error("Repeated meal");
  for (const o of data.orders)
    if (versions.get(o.id) !== o.version) throw Error("Outdated photo link");
  for (const m of data.meals) {
    const items = counts.get(m.meal);
    if (!items || (m.labels && m.labels.length !== items))
      throw Error("Invalid photo link");
  }
  for (const list of [
    data.meals.map((m) => m.meal),
    data.orders.map((o) => o.id),
  ])
    if (new Set(list).size !== list.length) throw Error("Repeated photo link");
  return data;
}
/** Run fingerprint first. A photo without a digest is refused, never skipped. */
export function outline(db: Connection): Outline {
  return parseOutline({
    format: 3,
    records: dump(db),
    meals: db
      .getAllSync<{
        meal: string;
        digest: string;
        caption: string | null;
        labels: string | null;
      }>("SELECT meal,digest,caption,labels FROM meal_photos ORDER BY meal")
      .map(({ labels, ...image }) =>
        labels ? { ...image, labels: JSON.parse(labels) } : { ...image },
      ),
    orders: db
      .getAllSync<Outline["orders"][number]>(
        "SELECT id,version,digest FROM order_photos ORDER BY id",
      )
      .map((row) => ({ ...row })),
  });
}
export function digestsIn(data: Outline) {
  return new Set([...data.meals, ...data.orders].map((p) => p.digest));
}
/** Convert a complete snapshot. Its photos go into the given map. */
export async function toOutline(
  { records, meals, orders }: Contents,
  hash: Hash,
  photos: Map<string, string>,
) {
  async function name<T extends { jpeg: string }>({ jpeg, ...rest }: T) {
    const digest = await hash(jpeg);
    photos.set(digest, jpeg);
    return { ...rest, digest };
  }
  const data = {
    format: 3,
    records,
    meals: [] as unknown[],
    orders: [] as unknown[],
  };
  for (const m of meals) data.meals.push(await name(m));
  for (const o of orders) data.orders.push(await name(o));
  return parseOutline(data);
}
export function toContents(
  data: Outline,
  read: (digest: string) => string,
): Contents {
  return {
    format: 2,
    records: data.records,
    meals: data.meals.map(({ meal, digest, ...rest }) => ({
      meal,
      jpeg: read(digest),
      ...rest,
    })),
    orders: data.orders.map(({ id, version, digest }) => ({
      id,
      version,
      jpeg: read(digest),
    })),
  };
}

type Meal = Outline["records"]["meals"][number];
type Order = Outline["records"]["orders"][number];
type Goal = Outline["records"]["goals"][number];
export type Entry =
  | { kind: "meal"; meal: Meal; image?: Outline["meals"][number] }
  | { kind: "order"; versions: Order[]; image?: Outline["orders"][number] }
  | { kind: "goal"; goal: Goal }
  | { kind: "profile"; profile: Profile };
/** One entry for each thing that syncs or changes as a unit. */
export function entries(data?: Outline) {
  const rows = new Map<string, Entry>();
  if (!data) return rows;
  const meals = new Map(data.meals.map((m) => [m.meal, m])),
    orders = new Map(data.orders.map((o) => [o.id, o]));
  for (const meal of data.records.meals)
    rows.set("meal:" + meal.id, {
      kind: "meal",
      meal,
      image: meals.get(meal.id),
    });
  for (const o of data.records.orders) {
    const key = "order:" + o.id;
    const found = rows.get(key);
    if (found?.kind === "order") found.versions.push(o);
    else
      rows.set(key, { kind: "order", versions: [o], image: orders.get(o.id) });
  }
  for (const goal of data.records.goals)
    rows.set("goal:" + goal.day, { kind: "goal", goal });
  const { profile } = data.records;
  if (profile) rows.set("profile:me", { kind: "profile", profile });
  return rows;
}

/**
 * Make the diary match the target, touching only entries that differ. New
 * photos must be staged. The caller owns the transaction, so a failed check
 * leaves the diary as it was.
 */
export function applyOutline(db: Connection, target: Outline) {
  const before = entries(outline(db)),
    after = entries(target);
  const changed = [...after].filter(
    ([key, row]) => JSON.stringify(row) !== JSON.stringify(before.get(key)),
  );
  // Keep photos that move between changed entries before their rows go.
  for (const [, row] of changed)
    if ("image" in row && row.image)
      for (const table of ["meal_photos", "order_photos"])
        db.runSync(
          `INSERT OR IGNORE INTO photo_inbox(digest,jpeg) SELECT digest,jpeg FROM ${table} WHERE digest=? LIMIT 1`,
          row.image.digest,
        );
  for (const [key, row] of before) {
    const next = after.get(key);
    if (next && JSON.stringify(next) === JSON.stringify(row)) continue;
    switch (row.kind) {
      case "meal":
        db.runSync("DELETE FROM meals WHERE id=?", row.meal.id);
        break;
      case "order":
        db.runSync("DELETE FROM saved_orders WHERE id=?", row.versions[0]!.id);
        break;
      case "goal":
        db.runSync("DELETE FROM goals WHERE day=?", row.goal.day);
        break;
      case "profile":
        profileStore(db).remove();
        break;
    }
  }
  for (const [, row] of changed) {
    switch (row.kind) {
      case "meal": {
        const { meal: m, image } = row;
        db.runSync(
          "INSERT INTO meals(id,revision,day,createdAt,zone) VALUES (?,?,?,?,?)",
          m.id,
          m.revision,
          m.day,
          m.createdAt,
          m.zone,
        );
        writeDetails(db, m.id, m.items, m.purchase, m.stall);
        if (
          image &&
          !db.runSync(
            `INSERT INTO meal_photos(meal,jpeg,digest,caption,labels)
 SELECT ?,jpeg,digest,CASE WHEN ? THEN ? END,nullif(?,'') FROM photo_inbox WHERE digest=?`,
            m.id,
            image.caption === null ? 0 : 1,
            image.caption ?? "",
            image.labels ? JSON.stringify(image.labels) : "",
            image.digest,
          ).changes
        )
          throw Error("Missing photo");
        break;
      }
      case "order": {
        row.versions.forEach((o, i) => {
          if (o.version !== i + 1) throw Error("Missing order revision");
          db.runSync(
            "INSERT INTO saved_orders VALUES (?,?,?)",
            o.id,
            o.version,
            JSON.stringify(o),
          );
        });
        const { image } = row;
        if (
          image &&
          !db.runSync(
            "INSERT INTO order_photos(id,version,jpeg,digest) SELECT ?,?,jpeg,digest FROM photo_inbox WHERE digest=?",
            image.id,
            image.version,
            image.digest,
          ).changes
        )
          throw Error("Missing photo");
        break;
      }
      case "goal":
        db.runSync(
          "INSERT INTO goals VALUES (?,?)",
          row.goal.day,
          JSON.stringify(row.goal),
        );
        break;
      case "profile":
        profileStore(db).save(row.profile);
        break;
    }
  }
  const receipts = new Set(target.records.receipts);
  for (const { operation } of db.getAllSync<{ operation: string }>(
    "SELECT operation FROM operation_receipts",
  ))
    if (!receipts.delete(operation))
      db.runSync("DELETE FROM operation_receipts WHERE operation=?", operation);
  for (const operation of receipts)
    db.runSync("INSERT INTO operation_receipts VALUES (?)", operation);
  clearInbox(db);
  if (
    db.getFirstSync("PRAGMA foreign_key_check") ||
    db.getFirstSync<{ quick_check: string }>("PRAGMA quick_check")
      ?.quick_check !== "ok" ||
    JSON.stringify(outline(db)) !== JSON.stringify(target)
  )
    throw Error("Diary verification failed");
}
