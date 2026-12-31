import { z } from "zod";
import { cleanJpeg } from "@diary/contracts";
import { backupSchema, photoLabels } from "../storage/schema";
import { checkPhoto, transaction, type Connection } from "../storage/database";
import { dump, keepProfile, replaceRecords, maxBytes } from "./backup";

export const maxPlaintext = 16_000_000;
const id = z.string().min(1).max(128);
const jpeg = z.string().max(130000);
const format = z.strictObject({
  format: z.literal(2),
  records: backupSchema,
  meals: z.array(
    z.strictObject({
      meal: id,
      jpeg,
      caption: z.string().max(100).nullable(),
      labels: photoLabels.optional(),
    }),
  ),
  orders: z.array(z.strictObject({ id, version: z.int().positive(), jpeg })),
});
export type Contents = z.infer<typeof format>;

export function checkImage(value: string) {
  checkPhoto(value);
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const stripped = cleanJpeg(bytes);
  // The app retains only square 224px thumbnails. Inspect the baseline frame.
  for (let pos = 2; pos < stripped.length - 4;) {
    const marker = stripped[pos + 1];
    if (marker === 192) {
      if (
        stripped[pos + 5] === 0 &&
        stripped[pos + 6] === 224 &&
        stripped[pos + 7] === 0 &&
        stripped[pos + 8] === 224
      )
        return;
      break;
    }
    if (marker === 218) break;
    pos += 2 + stripped[pos + 2]! * 256 + stripped[pos + 3]!;
  }
  throw Error("Invalid thumbnail dimensions");
}
function media(db: Connection) {
  return {
    meals: db
      .getAllSync<{
        meal: string;
        jpeg: string;
        caption: string | null;
        labels: string | null;
      }>("SELECT meal,jpeg,caption,labels FROM meal_photos ORDER BY meal")
      .map(({ labels, ...image }) =>
        labels
          ? { ...image, labels: photoLabels.parse(JSON.parse(labels)) }
          : image,
      ),
    orders: db.getAllSync<Contents["orders"][number]>(
      "SELECT id,version,jpeg FROM order_photos ORDER BY id",
    ),
  };
}
function size(text: string, max: number) {
  if (text.length > max || new TextEncoder().encode(text).length > max)
    throw Error("Backup too large");
}
function validate(data: Contents) {
  size(JSON.stringify(data.records), maxBytes);
  const versions = new Map(data.records.orders.map((o) => [o.id, o.version]));
  for (const o of data.orders)
    if (versions.get(o.id) !== o.version) throw Error("Outdated photo link");
  const counts = new Map(data.records.meals.map((m) => [m.id, m.items.length]));
  for (const m of data.meals) {
    if (m.labels && counts.get(m.meal) !== m.labels.length)
      throw Error("Invalid photo labels");
    checkImage(m.jpeg);
  }
  for (const o of data.orders) checkImage(o.jpeg);
}
export function snapshot(db: Connection) {
  let text = "";
  transaction(db, () => {
    const bytes = db.getFirstSync<{ n: number }>(
      "SELECT (SELECT coalesce(sum(length(jpeg)),0) FROM meal_photos)+(SELECT coalesce(sum(length(jpeg)),0) FROM order_photos) n",
    )!.n;
    if (bytes > maxPlaintext) throw Error("Backup too large");
    const data = format.parse({ format: 2, records: dump(db), ...media(db) });
    validate(data);
    text = JSON.stringify(data);
    size(text, maxPlaintext);
  });
  return text;
}
export function parseContents(text: string) {
  size(text, maxPlaintext);
  const data = format.parse(JSON.parse(text));
  validate(data);
  return data;
}
function replace(db: Connection, data: Contents) {
  transaction(db, () => {
    writeContents(db, { ...data, records: keepProfile(db, data.records) });
    db.execSync("DELETE FROM sync_state");
  });
}
export function writeContents(db: Connection, data: Contents) {
  replaceRecords(db, data.records);
  for (const m of data.meals) {
    if (m.caption === null)
      db.runSync(
        "INSERT INTO meal_photos(meal,jpeg) VALUES(?,?)",
        m.meal,
        m.jpeg,
      );
    else
      db.runSync(
        "INSERT INTO meal_photos(meal,jpeg,caption) VALUES(?,?,?)",
        m.meal,
        m.jpeg,
        m.caption,
      );
    if (m.labels)
      db.runSync(
        "UPDATE meal_photos SET labels=? WHERE meal=?",
        JSON.stringify(m.labels),
        m.meal,
      );
  }
  for (const o of data.orders)
    db.runSync(
      "INSERT INTO order_photos(id,version,jpeg) VALUES(?,?,?)",
      o.id,
      o.version,
      o.jpeg,
    );
  const saved = media(db);
  for (const kind of ["meals", "orders"] as const) {
    if (
      saved[kind].length !== data[kind].length ||
      saved[kind].some(
        (row, i) => JSON.stringify(row) !== JSON.stringify(data[kind][i]),
      )
    )
      throw Error("Photo verification failed");
  }
  if (
    db.getFirstSync("PRAGMA foreign_key_check") ||
    db.getFirstSync<{ quick_check: string }>("PRAGMA quick_check")
      ?.quick_check !== "ok"
  )
    throw Error("Invalid restore");
}
/** What the restore screen shows before anything is replaced. */
export function summary(
  db: Connection,
  {
    records,
    meals,
    orders,
  }: Pick<Contents, "records"> & {
    meals: unknown[];
    orders: unknown[];
  },
) {
  const days = records.meals.map((m) => m.day).sort();
  return {
    current:
      db.getFirstSync<{
        count: number;
        first: string | null;
        last: string | null;
      }>(
        "SELECT count(*) AS count,min(day) AS first,max(day) AS last FROM meals",
      ) ?? undefined,
    count: days.length,
    from: days[0],
    to: days.at(-1),
    orders: new Set(records.orders.map((o) => o.id)).size,
    goals: records.goals.length,
    photos: meals.length + orders.length,
    profile: !!records.profile,
  };
}
export function generation(db: Connection) {
  return (
    db.getFirstSync<{ changes: number }>("SELECT total_changes() AS changes")!
      .changes +
    ":" +
    db.getFirstSync<{ data_version: number }>("PRAGMA data_version")!
      .data_version
  );
}
export function previewRestore(
  db: Connection,
  scratch: Connection,
  text: string,
) {
  const data = parseContents(text);
  replace(scratch, data);
  const revision = generation(db);
  let pending: Contents | undefined = data;
  return {
    ...summary(db, data),
    discard() {
      pending = undefined;
    },
    apply() {
      const current = pending;
      pending = undefined;
      if (!current || generation(db) !== revision)
        throw Error("Expired preview");
      replace(db, current);
    },
  };
}
