import test from "node:test";
import assert from "node:assert/strict";
import { OpenFailure } from "../src/platform/storage/failure";
import { getKey, unlock } from "../src/platform/storage/encryption";
import {
  validDay,
  shift,
  localDay,
  preview,
} from "../src/features/diary/model";
const because = (reason: string) => (error: unknown) =>
  error instanceof OpenFailure && error.reason === reason;
test("create once, never replace the key of an existing diary", async () => {
  const existing = "aa".repeat(32),
    fresh = "ab".repeat(32);
  let saved = "";
  const vault = {
    read: async () => existing,
    generate: () => fresh,
    store: async (k: string) => {
      saved = k;
    },
  };
  assert.equal(await getKey(true, vault), existing);
  await assert.rejects(
    getKey(true, { ...vault, read: async () => null }),
    because("key-missing"),
  );
  await assert.rejects(
    getKey(true, {
      ...vault,
      read: async () => {
        throw Error();
      },
    }),
    because("key-unreadable"),
  );
  assert.equal(saved, "");
  assert.equal(await getKey(false, vault), fresh);
  assert.equal(saved, fresh);
});
test("refuse unencrypted SQLite, invalid key material or failed decryption before migration", () => {
  const calls: string[] = [];
  const db = {
    execSync: (sql: string) => {
      calls.push(sql);
    },
    getFirstSync: (sql: string) => {
      calls.push(sql);
      return null;
    },
  };
  const key = "ca".repeat(32);
  assert.throws(() => unlock(db, key), because("unsupported"));
  assert.deepEqual(calls, ["PRAGMA cipher_version"]);
  assert.throws(() => unlock(db, "invalid"));
  assert.throws(
    () =>
      unlock(
        {
          ...db,
          getFirstSync(sql: string) {
            if (sql.includes("cipher_version")) return { cipher_version: "4" };
            throw Error("wrong key");
          },
        },
        key,
      ),
    /wrong key/,
  );
  assert.equal(calls.filter((sql) => sql.startsWith("PRAGMA key")).length, 1);
});
test("date checks use local calendar days and handle year boundaries and leap days", () => {
  assert.equal(localDay(new Date(2026, 11, 25, 0, 1)), "2026-12-25");
  assert.equal(shift("2026-01-01", -1), "2025-12-31");
  assert.ok(validDay("2024-02-29"));
  assert.ok(!validDay("2026-02-29"));
  assert.throws(() => preview("2024-03-01", []));
});
