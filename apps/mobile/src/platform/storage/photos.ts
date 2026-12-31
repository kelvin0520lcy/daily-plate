import type { Connection } from "./database";

export type Hash = (text: string) => Promise<string>;

/** Name every stored photo by its SHA-256. New photos start without one. */
export async function fingerprint(db: Connection, hash: Hash) {
  for (const [table, key] of [
    ["meal_photos", "meal"],
    ["order_photos", "id"],
  ] as const) {
    for (;;) {
      const rows = db.getAllSync<{ key: string; jpeg: string }>(
        `SELECT ${key} AS key,jpeg FROM ${table} WHERE digest IS NULL LIMIT 50`,
      );
      if (!rows.length) break;
      for (const { key: row, jpeg } of rows)
        // The photo may have been replaced while hashing. Then the next pass takes it.
        db.runSync(
          `UPDATE ${table} SET digest=? WHERE ${key}=? AND jpeg=?`,
          await hash(jpeg),
          row,
          jpeg,
        );
    }
  }
}
const anywhere = `(SELECT digest,jpeg FROM meal_photos
  UNION ALL SELECT digest,jpeg FROM order_photos
  UNION ALL SELECT digest,jpeg FROM photo_inbox) WHERE digest=?`;
export function readPhoto(db: Connection, digest: string) {
  const row = db.getFirstSync<{ jpeg: string }>(
    `SELECT jpeg FROM ${anywhere} LIMIT 1`,
    digest,
  );
  if (!row) throw Error("Missing photo");
  return row.jpeg;
}
export function photoSize(db: Connection, digest: string) {
  const row = db.getFirstSync<{ n: number }>(
    `SELECT length(jpeg) AS n FROM ${anywhere} LIMIT 1`,
    digest,
  );
  if (!row) throw Error("Missing photo");
  return row.n;
}
export function hasPhoto(db: Connection, digest: string) {
  return !!db.getFirstSync(
    `SELECT 1 AS found FROM ${anywhere} LIMIT 1`,
    digest,
  );
}
/** Caller checks the image and its digest first. */
export function stage(db: Connection, digest: string, jpeg: string) {
  db.runSync(
    "INSERT OR IGNORE INTO photo_inbox(digest,jpeg) VALUES(?,?)",
    digest,
    jpeg,
  );
}
export function clearInbox(db: Connection) {
  db.execSync("DELETE FROM photo_inbox");
}
