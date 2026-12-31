import { createHash } from "node:crypto";
import { encode } from "jpeg-js";
import { DatabaseSync } from "node:sqlite";
import {
  migrate,
  repository,
  type Connection,
} from "../../src/platform/storage/database";
export function open(path = ":memory:", bootstrap = true) {
  const sqlite = new DatabaseSync(path);
  const db: Connection = {
    execSync: (sql) => sqlite.exec(sql),
    runSync: (sql, ...values) => ({
      changes: Number(sqlite.prepare(sql).run(...values).changes),
    }),
    getFirstSync: <T>(sql: string, ...values: (string | number)[]) =>
      (sqlite.prepare(sql).get(...values) as T) ?? null,
    getAllSync: <T>(sql: string, ...values: (string | number)[]) =>
      sqlite.prepare(sql).all(...values) as T[],
  };
  if (bootstrap) migrate(db);
  return { sqlite, db, diary: repository(db) };
}

export const hash = async (text: string) =>
  createHash("sha256").update(text).digest("hex");
/** A thumbnail that differs for each seed. More detail makes a bigger file. */
export function picture(seed: number, detail = 255) {
  const data = Buffer.alloc(224 * 224 * 4);
  let n = seed + 1;
  for (let i = 0; i < data.length; i++) {
    n = (n * 48271) % 2147483647;
    data[i] = n % (detail + 1);
  }
  return encode({ width: 224, height: 224, data }, 50).data.toString("base64");
}
