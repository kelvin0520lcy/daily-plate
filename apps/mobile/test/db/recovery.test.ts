import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./fixture";
import { reviewDevice } from "../../src/platform/backup/recovery";
import { encode } from "jpeg-js";
const day = "2026-12-01";
const photo = encode({
  width: 224,
  height: 224,
  data: Buffer.alloc(224 * 224 * 4, 100),
}).data.toString("base64");
function save(store: ReturnType<typeof open>, id: string, name = id) {
  store.diary.save({
    day,
    createdAt: "2026-12-01T04:00:00Z",
    id,
    revision: 0,
    zone: "Asia/Singapore",
    operation: id,
    photo,
    caption: name,
    purchase: { kind: "paid", date: day, currency: "SGD", cents: 230 },
    foods: [{ name, amount: 50, basis: 100, values: { protein: 20 } }],
  });
}
test("shared history copies only after review, preserves private edits and never repeats deleted copies", () => {
  const guest = open(),
    a = open(),
    b = open();
  save(guest, "rice");
  save(guest, "toast");
  save(a, "rice", "personal");
  save(a, "fruit");
  const plan = reviewDevice(guest.db, a.db);
  assert.equal(plan.count, 1);
  assert.equal(plan.to, day);
  assert.equal(a.diary.list(day).length, 2);
  plan.apply(guest.db);
  assert.throws(() => plan.apply(guest.db));
  const rows = a.diary.list(day);
  assert.equal(rows.length, 3);
  assert.equal(rows.find((m) => m.id === "rice")?.caption, "personal");
  assert.deepEqual(
    rows.find((m) => m.id === "toast"),
    guest.diary.list(day).find((m) => m.id === "toast"),
  );
  a.diary.remove("delete", "toast", 1);
  assert.equal(reviewDevice(guest.db, a.db).count, 0);
  assert.equal(guest.diary.list(day).length, 2);
  assert.equal(b.diary.list(day).length, 0);
});
test("changed diaries and interrupted photo writes cannot partially copy history", () => {
  const guest = open(),
    a = open();
  save(guest, "one");
  const first = reviewDevice(guest.db, a.db);
  save(guest, "two");
  assert.throws(() => first.apply(guest.db));
  const second = reviewDevice(guest.db, a.db);
  save(a, "other");
  assert.throws(() => second.apply(guest.db));
  a.db.execSync(
    "CREATE TRIGGER bad BEFORE INSERT ON meal_photos WHEN new.meal='two' BEGIN SELECT RAISE(ABORT,'full'); END",
  );
  const third = reviewDevice(guest.db, a.db);
  assert.throws(() => third.apply(guest.db), /full/);
  assert.equal(a.diary.list(day).length, 1);
  assert.equal(reviewDevice(guest.db, a.db).count, 2);
});
