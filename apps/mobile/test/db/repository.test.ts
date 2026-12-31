import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./fixture";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "../../src/platform/storage/database";
import { snapshot } from "../../src/platform/backup/portable";
import { StaleMeal } from "../../src/features/diary/model";

const command = {
  operation: "save",
  id: "meal",
  revision: 0,
  day: "2026-12-25",
  zone: "Asia/Singapore",
  createdAt: "2026-12-25T05:00:00Z",
  foods: [
    {
      name: "A's bread",
      basis: 40,
      amount: 60,
      values: { energy: 160, protein: 12 },
    },
    {
      name: "B",
      basis: 1,
      amount: 1,
      values: { sodium: 200, energy: 0, protein: 0 },
    },
  ],
};
test("reopen a real file, edit once, reject stale edits and move across dates", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "plate-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "test.db");
  const first = open(path);
  assert.deepEqual(first.diary.list(command.day), []);
  first.diary.save(command);
  first.diary.save(command);
  first.sqlite.close();
  const { diary, sqlite } = open(path);
  t.after(() => sqlite.close());
  const meals = diary.list(command.day);
  assert.equal(meals.length, 1);
  assert.equal(meals[0]!.id, command.id);
  assert.deepEqual(meals[0]!.items[0]!.scaled, { energy: 240, protein: 18 });
  assert.equal(meals[0]!.items[1]!.scaled.sodium, 200);
  const edit = {
    ...command,
    operation: "edit",
    revision: 1,
    foods: [{ ...command.foods[0]!, amount: 40 }, command.foods[1]!],
  };
  diary.save(edit);
  diary.save(edit);
  assert.equal(diary.list(command.day)[0]!.revision, 2);
  assert.equal(diary.list(command.day)[0]!.items[0]!.scaled.energy, 160);
  assert.throws(() => diary.save({ ...edit, operation: "stale" }), StaleMeal);
  assert.throws(() => diary.remove("old", command.id, 1), StaleMeal);
  diary.save({ ...edit, operation: "move", revision: 2, day: "2026-12-24" });
  assert.deepEqual(diary.list(command.day), []);
  assert.equal(diary.list("2026-12-24").length, 1);
});
test("copy is independent, delete cascades, a replay cannot resurrect a meal", () => {
  const { diary, sqlite } = open();
  diary.save(command);
  diary.save({
    ...command,
    operation: "copy",
    id: "copy-id",
    day: "2026-12-24",
  });
  diary.remove("delete", command.id, 1);
  diary.remove("delete", command.id, 1);
  diary.save(command);
  assert.deepEqual(diary.list(command.day), []);
  assert.equal(diary.list("2026-12-24")[0]!.items.length, 2);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM meal_items").get()!.n, 2);
  assert.equal(
    sqlite.prepare("SELECT count(*) n FROM nutrient_snapshots").get()!.n,
    5,
  );
  sqlite.close();
});
test("a mid-save fault rolls back parent, items, values and receipt and allows retry", () => {
  const { diary, sqlite } = open();
  const fail =
    "CREATE TRIGGER fault BEFORE INSERT ON meal_items WHEN NEW.name='B' BEGIN SELECT RAISE(ABORT,'fault'); END";
  sqlite.exec(fail);
  assert.throws(() => diary.save(command), /fault/);
  assert.deepEqual(diary.list(command.day), []);
  sqlite.exec("DROP TRIGGER fault");
  diary.save(command);
  sqlite.exec(fail);
  assert.throws(
    () => diary.save({ ...command, revision: 1, operation: "edit" }),
    /fault/,
  );
  assert.equal(diary.list(command.day)[0]!.revision, 1);
  assert.equal(diary.list(command.day)[0]!.items.length, 2);
  sqlite.close();
});
test("a meal in progress is kept apart from the diary, its backup and its sync", () => {
  const { db, diary, sqlite } = open();
  const empty = snapshot(db);
  assert.equal(diary.unfinished!.read(), undefined);
  diary.unfinished!.write("one", 5);
  diary.unfinished!.write("two", 1798700000000);
  assert.deepEqual(
    { ...diary.unfinished!.read() },
    { text: "two", until: 1798700000000 },
  );
  assert.equal(snapshot(db), empty);
  diary.unfinished!.clear();
  assert.equal(diary.unfinished!.read(), undefined);
  sqlite.close();
});
test("migrations are repeatable and a newer schema is left untouched", () => {
  const { db, sqlite } = open();
  migrate(db);
  sqlite.exec("PRAGMA user_version = 99");
  assert.throws(() => migrate(db));
  assert.equal(sqlite.prepare("PRAGMA user_version").get()!.user_version, 99);
  sqlite.close();
});

test("failed bootstrap leaves no partially migrated schema", () => {
  const { db, sqlite } = open(":memory:", false);
  sqlite.exec("CREATE TABLE meal_items (id TEXT)");
  assert.throws(() => migrate(db), /already exists/);
  assert.equal(sqlite.prepare("PRAGMA user_version").get()!.user_version, 0);
  assert.equal(
    sqlite.prepare("SELECT name FROM sqlite_master WHERE name='meals'").get(),
    undefined,
  );
  sqlite.exec("DROP TABLE meal_items");
  migrate(db);
  assert.equal(sqlite.prepare("PRAGMA user_version").get()!.user_version, 11);
  sqlite.close();
});

test("recent diary entries include complete non-photo servings, isolated by diary and ordered by creation", () => {
  const { diary } = open();
  diary.save(command);
  diary.save({
    ...command,
    id: "recent",
    operation: "another",
    day: "2026-12-24",
    createdAt: "2026-12-25T08:00:00Z",
  });
  diary.save({
    ...command,
    id: "picture",
    operation: "photo",
    photo: "/9j/AAAA",
  });
  assert.deepEqual(
    diary.recentEntries?.().map((m) => m.id),
    ["recent", "meal"],
  );
  assert.deepEqual(
    diary.recentEntries?.()[0]?.items,
    diary.list("2026-12-24")[0]?.items,
  );
  assert.deepEqual(open().diary.recentEntries?.(), []);
  diary.remove("erase", "recent", 1);
  assert.deepEqual(
    diary.recentEntries?.().map((m) => m.id),
    ["meal"],
  );
});

test("a logged barcode brings back its newest label, whole or as a UPC, until the meal is deleted", () => {
  const { diary } = open();
  const bar = {
    name: "Dark chocolate",
    barcode: "0012345678905",
    basis: 100,
    amount: 25,
    values: { energy: 540, sodium: 0 },
  };
  diary.save({ ...command, foods: [...command.foods, bar] });
  diary.save({
    ...command,
    id: "newer",
    operation: "newer",
    // Logged later, for an earlier day.
    day: "2026-12-20",
    createdAt: "2026-12-26T05:00:00Z",
    foods: [{ ...bar, amount: 40, values: { energy: 560, protein: 7 } }],
  });
  const newest = { ...bar, amount: 40, values: { energy: 560, protein: 7 } };
  assert.deepEqual(diary.packaged?.(bar.barcode), newest);
  assert.deepEqual(diary.packaged?.("012345678905"), {
    ...newest,
    barcode: "012345678905",
  });
  assert.equal(diary.packaged?.("12345678"), undefined);
  diary.remove("undo", "newer", 1);
  assert.deepEqual(diary.packaged?.(bar.barcode), bar);
  assert.equal(open().diary.packaged?.(bar.barcode), undefined);
});
