import { locationFor } from "../../src/platform/account/profiles";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "jpeg-js";
import { open } from "./fixture";
import { library, targets } from "../../src/platform/storage/records";
import { dump } from "../../src/platform/backup/backup";
import { snapshot, previewRestore } from "../../src/platform/backup/portable";

const photo = encode({
  width: 224,
  height: 224,
  data: Buffer.alloc(224 * 224 * 4, 125),
}).data.toString("base64");
const day = "2026-12-25";
const foods = [
  { name: "Rice", amount: 110, basis: 100, values: { energy: 130 } },
];
function seed(n = 1) {
  const store = open();
  for (let i = 0; i < n; i++)
    store.diary.save({
      id: "m" + i,
      day,
      revision: 0,
      createdAt: "2026-12-25T03:00:00Z",
      zone: "Asia/Singapore",
      operation: "receipt" + i,
      foods,
      photo,
      caption: "饭 " + i,
    });
  const lib = library(store.db);
  lib.save({ id: "s", version: 1, title: "Lunch", foods });
  lib.save({ id: "s", version: 2, title: "Rice", foods, photo });
  targets(store.db).set({
    day,
    pins: ["protein"],
    limits: { SGD: 500 },
    targets: { energy: 2000 },
  });
  return store;
}
test("portable restore preserves all pictures beyond recent view and receipts without changing legacy JSON", () => {
  const a = seed(26),
    b = open(),
    text = snapshot(a.db);
  assert.ok(!JSON.stringify(dump(a.db)).includes(photo));
  const preview = previewRestore(b.db, open().db, text);
  assert.equal(preview.photos, 27);
  assert.deepEqual(
    { ...preview.current },
    { count: 0, first: null, last: null },
  );
  assert.equal(preview.orders, 1);
  assert.equal(preview.count, 26);
  assert.equal(b.diary.list(day).length, 0);
  preview.apply();
  assert.equal(snapshot(b.db), text);
  assert.equal(library(b.db).list()[0]?.photo, photo);
  assert.equal(b.diary.list(day).find((m) => m.id === "m25")?.caption, "饭 25");
  assert.throws(() => preview.apply());
});
test("invalid links, altered images, versions and partial imports fail closed", () => {
  const a = seed(),
    text = snapshot(a.db);
  for (const invalid of [
    text.replace('"format":2', '"format":3'),
    text.replace('"meal":"m0"', '"meal":"missing"'),
    text.replace(photo, "/9j/AAAA"),
    text.replace('"version":2,"jpeg"', '"version":1,"jpeg"'),
    text.slice(0, -3),
  ]) {
    assert.notEqual(invalid, text);
    assert.throws(() => previewRestore(a.db, open().db, invalid));
    assert.equal(snapshot(a.db), text);
  }
  const b = seed(2),
    before = snapshot(b.db);
  const pending = previewRestore(b.db, open().db, text);
  b.db.execSync(
    "CREATE TRIGGER fail_media BEFORE INSERT ON order_photos BEGIN SELECT RAISE(ABORT,'out of space'); END",
  );
  assert.throws(() => pending.apply(), /out of space/);
  assert.equal(snapshot(b.db), before);
});
test("discarded and stale previews cannot overwrite subsequent meals", () => {
  const a = seed(),
    b = seed(2);
  const first = previewRestore(b.db, open().db, snapshot(a.db));
  first.discard();
  first.discard();
  assert.throws(() => first.apply());
  const second = previewRestore(b.db, open().db, snapshot(a.db));
  b.diary.remove("delete", "m0", 1);
  assert.throws(() => second.apply());
  assert.equal(b.diary.list(day)[0]?.id, "m1");
});

test("reopening different owners keeps photos, goals, exports and receipts isolated", (t) => {
  const root = mkdtempSync(join(tmpdir(), "plate-profiles-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pathFor = (id?: string) => join(root, locationFor(id).name);
  const first = pathFor(crypto.randomUUID()),
    second = pathFor(crypto.randomUUID()),
    local = pathFor();
  const original = seed(),
    data = snapshot(original.db);
  original.sqlite.close();
  const a = open(first),
    scratch = open();
  const preview = previewRestore(a.db, scratch.db, data);
  preview.apply();
  a.sqlite.close();
  scratch.sqlite.close();
  for (const path of [second, local]) {
    const b = open(path);
    try {
      assert.deepEqual(b.diary.list(day), []);
      assert.deepEqual(library(b.db).list(), []);
      assert.deepEqual(targets(b.db).history(), []);
      assert.equal(snapshot(b.db).includes(photo), false);
      b.diary.save({
        id: "m0",
        day,
        revision: 0,
        createdAt: "2026-12-25T03:00:00Z",
        zone: "Asia/Singapore",
        operation: "receipt0",
        foods,
      });
      assert.equal(b.diary.list(day).length, 1);
      assert.equal(b.diary.list(day)[0]?.photo, undefined);
    } finally {
      b.sqlite.close();
    }
  }
  const reopened = open(first);
  try {
    assert.equal(snapshot(reopened.db), data);
  } finally {
    reopened.sqlite.close();
  }
});

test("photo labels survive encrypted snapshot restore and reject corrupt coordinates or mismatched counts", () => {
  const a = open(),
    b = open();
  const labels = [{ point: { x: 12, y: 85 }, uncertain: true }];
  a.diary.save({
    id: "one",
    day,
    revision: 0,
    createdAt: "2026-12-25T03:00:00Z",
    zone: "Asia/Singapore",
    operation: "receipt",
    foods,
    photo,
    labels,
  });
  const text = snapshot(a.db);
  assert.ok(!JSON.stringify(dump(a.db)).includes("uncertain"));
  previewRestore(b.db, open().db, text).apply();
  assert.deepEqual(b.diary.list(day)[0]!.labels, labels);
  for (const bad of [
    [...labels, ...labels],
    [{ point: { x: -1, y: 20 }, uncertain: false }],
  ]) {
    const data = JSON.parse(text);
    data.meals[0].labels = bad;
    assert.throws(() => previewRestore(b.db, open().db, JSON.stringify(data)));
    assert.equal(snapshot(b.db), text);
  }
});

test("restore preview compares the existing diary with the incoming backup", () => {
  const a = seed(2),
    b = seed(1),
    scratch = open();
  try {
    const preview = previewRestore(b.db, scratch.db, snapshot(a.db));
    assert.deepEqual(
      { ...preview.current },
      { count: 1, first: day, last: day },
    );
    assert.equal(preview.count, 2);
    preview.discard();
    assert.equal(b.diary.list(day).length, 1);
  } finally {
    a.sqlite.close();
    b.sqlite.close();
    scratch.sqlite.close();
  }
});
