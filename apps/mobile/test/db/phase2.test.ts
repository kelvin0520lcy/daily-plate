import test from "node:test";
import assert from "node:assert/strict";
import { open, picture } from "./fixture";
import { migrate } from "../../src/platform/storage/database";
import { library, targets } from "../../src/platform/storage/records";
import { dump, prepare, restore, csv } from "../../src/platform/backup/backup";
import { reviewDevice } from "../../src/platform/backup/recovery";
import { type Order, type Goals, scale, shift } from "@diary/core";
const day = "2026-12-25";
const order: Order = {
  id: "o",
  version: 1,
  title: "Breakfast",
  stall: "Corner",
  foods: [
    {
      name: "Oats",
      amount: 60,
      basis: 40,
      values: { protein: 12, energy: 160 },
    },
  ],
  purchase: { kind: "paid", date: day, cents: 550, currency: "SGD" },
};
const goal: Goals = {
  day,
  limits: { SGD: 1000 },
  targets: { energy: 2200 },
  pins: ["sodium"],
};
const command = {
  ...order,
  id: "a",
  day,
  revision: 0,
  operation: "one",
  zone: "Asia/Singapore",
  createdAt: "2026-12-25T05:00:00Z",
};
function seed() {
  const first = open();
  first.diary.save(command);
  library(first.db).save(order);
  targets(first.db).set(goal);
  return first;
}
test("Phase 1 rows survive schema upgrade, new money and stall survive edits", () => {
  const { db, diary } = open(":memory:", false);
  migrate(db, 1);
  db.execSync(
    "INSERT INTO meals VALUES('first',1,'2026-12-25','2026-12-25T05:00:00Z','UTC');INSERT INTO meal_items VALUES('first',0,'Rice',100,100);INSERT INTO nutrient_snapshots VALUES('first',0,'energy',130,130)",
  );
  migrate(db);
  const prior = diary.list(day)[0]!;
  assert.equal(prior.purchase, undefined);
  assert.equal(prior.items[0]!.scaled.energy, 130);
  diary.save({ ...command, id: prior.id, revision: 1 });
  assert.deepEqual(diary.list(day)[0]!.purchase, order.purchase);
  assert.equal(diary.list(day)[0]!.stall, "Corner");
});
test("versions, private orders and goal history stay independent of logged food", () => {
  const { db, diary } = seed(),
    lib = library(db),
    goals = targets(db);
  const revision = {
    ...order,
    version: 2,
    foods: [{ ...order.foods[0]!, amount: 20 }],
  };
  lib.save(revision);
  assert.throws(() => lib.save(revision));
  assert.equal(lib.list().length, 1);
  assert.equal(diary.list(day)[0]!.items[0]!.amount, 60);
  assert.deepEqual(goals.effective("2026-12-26"), goal);
  assert.deepEqual(goals.effective("2026-12-24"), goal);
  goals.set({ ...goal, day: "2026-12-28", targets: { energy: 1800 } });
  assert.equal(goals.effective("2026-12-24").targets.energy, 2200);
  assert.equal(goals.effective("2026-12-27").targets.energy, 2200);
  assert.equal(goals.effective("2026-12-28").targets.energy, 1800);
  assert.equal(goals.history().length, 2);
  lib.remove(order.id, 2);
  assert.equal(lib.list().length, 0);
  assert.deepEqual(
    diary.list(day)[0]!.items[0]!.scaled,
    scale(order.foods[0]!).scaled,
  );
});
test("a week of goals reads the history once and sees later changes", () => {
  const { db } = open();
  const goals = targets(db);
  const saved = Array.from({ length: 365 }, (_, i) => shift("2026-01-01", i));
  for (const [i, day] of saved.entries())
    goals.set({ day, targets: { energy: 1500 + i }, limits: {}, pins: [] });
  let reads = 0;
  const counted = targets({
    ...db,
    getAllSync: (sql, ...params) => {
      reads++;
      return db.getAllSync(sql, ...params);
    },
  });
  const week = Array.from({ length: 8 }, (_, i) => shift("2026-06-01", i));
  const goalOn = counted.lookup();
  const found = week.map(goalOn);
  assert.equal(reads, 1);
  assert.deepEqual(found, week.map(goals.effective));
  goals.set({ ...found[0]!, targets: { energy: 9 } });
  assert.equal(counted.lookup()(week[0]!).targets.energy, 9);
});
test("backup validates in isolation, restores on a clean store, CSV distinguishes zero and gaps", () => {
  const first = seed(),
    next = open(),
    temp = open();
  const payload = dump(first.db);
  const ready = prepare(JSON.stringify(payload), temp.db);
  assert.equal(next.diary.list(day).length, 0);
  restore(next.db, ready);
  assert.deepEqual(dump(next.db), payload);
  assert.match(csv(payload), /2026-12-25,1,550/);
  assert.ok(!csv(payload).includes("Oats"));
});
test("invalid, duplicate, oversized and incompatible backups never touch live data", () => {
  const { db } = seed(),
    snapshot = dump(db);
  for (const text of [
    "{",
    " ".repeat(5000001),
    JSON.stringify({ ...snapshot, version: 2 }),
    JSON.stringify({
      ...snapshot,
      meals: [...snapshot.meals, ...snapshot.meals],
    }),
    JSON.stringify(snapshot).replace('"cents":550', '"cents":-1'),
    JSON.stringify(snapshot).replace('"protein":18', '"protein":38'),
  ]) {
    assert.throws(() => prepare(text, open().db));
    assert.deepEqual(dump(db), snapshot);
  }
});
test("interrupted replacement rolls back even after the old diary was cleared", () => {
  const { db, sqlite } = seed(),
    before = dump(db);
  sqlite.exec(
    "CREATE TRIGGER stop BEFORE INSERT ON meals BEGIN SELECT RAISE(ABORT,'stop'); END",
  );
  assert.throws(() => restore(db, before), /stop/);
  assert.deepEqual(dump(db), before);
});

test("restoring a week preserves price dates, historical goals, and 20 versioned combinations", () => {
  const { db, diary } = seed();
  const lib = library(db);
  for (let i = 1; i < 20; i++) lib.save({ ...order, id: "order-" + i });
  lib.save({ ...order, version: 2, title: "Updated breakfast" });
  for (let i = 1; i <= 6; i++)
    diary.save({
      ...command,
      id: "m" + i,
      operation: "op" + i,
      day: "2026-12-" + (25 - i),
      purchase:
        i % 2
          ? { kind: "prepaid" }
          : { kind: "paid", currency: "MYR", date: day, cents: 620 },
    });
  targets(db).set({ ...goal, day: "2026-12-20", targets: { protein: 70 } });
  const fresh = open();
  const original = dump(db);
  restore(fresh.db, prepare(JSON.stringify(original), open().db));
  assert.deepEqual(dump(fresh.db), original);
  assert.equal(library(fresh.db).list().length, 20);
  assert.equal(targets(fresh.db).effective("2026-12-21").targets.protein, 70);
  assert.equal(csv(original).trim().split("\r\n").length, 8);
});
test("barcode survives diary, saved order and archive round trip", () => {
  const { db, diary } = open();
  const foods = [{ ...order.foods[0]!, barcode: "001234567890" }];
  diary.save({ ...command, foods });
  library(db).save({ ...order, foods });
  const copy = open();
  restore(copy.db, dump(db));
  assert.equal(copy.diary.list(day)[0]!.items[0]!.barcode, "001234567890");
  assert.equal(library(copy.db).list()[0]!.foods[0]!.barcode, "001234567890");
});
test("estimated spending stays distinct across JSON and CSV exports", () => {
  const a = open(),
    b = open();
  try {
    a.diary.save({
      id: "synthetic",
      operation: "estimate",
      day,
      zone: "Asia/Singapore",
      createdAt: "2026-12-25T00:00:00.000Z",
      revision: 0,
      foods: order.foods,
      purchase: { kind: "estimated", cents: 425, currency: "SGD" },
    });
    const backup = dump(a.db);
    restore(b.db, backup);
    assert.equal(b.diary.list(day)[0]?.purchase?.kind, "estimated");
    assert.match(csv(backup), /estimated_SGD_cents/);
    assert.match(csv(backup), /2026-12-25,1,0,0,0,0,1,425,0/);
  } finally {
    a.sqlite.close();
    b.sqlite.close();
  }
});
test("local thumbnails survive repeats, never enter exports and disappear with their owners", () => {
  const { diary, db } = open(),
    photo = "/9j/AAAA";
  diary.save({ ...command, photo });
  assert.equal(diary.list(day)[0]?.photo, photo);
  assert.equal(diary.recentPhotos?.()[0]?.photo, photo);
  const lib = library(db);
  lib.save({ ...order, photo });
  assert.equal(lib.list()[0]?.photo, photo);
  assert.ok(!JSON.stringify(dump(db)).includes(photo));
  assert.throws(() =>
    diary.save({
      ...command,
      id: "bad",
      operation: "bad",
      photo: "https://remote",
    }),
  );
  assert.equal(diary.list(day).length, 1);
  diary.remove("del", command.id, 1);
  assert.deepEqual(diary.recentPhotos?.(), []);
  assert.equal(lib.list()[0]?.photo, photo);
  restore(db, dump(db));
  assert.equal(lib.list()[0]?.photo, undefined);
});
test("captions stay with local thumbnails across edits and out of JSON", () => {
  const { diary, db } = open(),
    photo = "/9j/AAAB",
    caption = "Steamed chicken rice";
  diary.save({ ...command, photo, caption });
  assert.equal(diary.recentPhotos?.()[0]?.caption, caption);
  assert.ok(!JSON.stringify(dump(db)).includes(caption));
});
test("weekly reads and ingredient lookup can omit private thumbnails", () => {
  const { db, diary } = open(),
    photo = "/9j/AAAA";
  diary.save({ ...command, photo, caption: "Oats" });
  const lib = library(db);
  lib.save({ ...order, photo });
  assert.equal(diary.list(day, false)[0]?.photo, undefined);
  assert.equal(lib.list(false)[0]?.photo, undefined);
  assert.equal(lib.list()[0]?.photo, photo);
});

test("recent photos are batched, in newest order, with no duplicate crops", () => {
  const { db, diary, sqlite } = open();
  try {
    const photos = ["/9j/AAAA", "/9j/BBBB", "/9j/AAAA"];
    photos.forEach((photo, i) =>
      diary.save({
        ...command,
        photo,
        createdAt: "2026-12-25T00:0" + i + ":00.000Z",
        id: "pic" + i,
        operation: "pic" + i,
      }),
    );
    const read = db.getAllSync.bind(db);
    let queries = 0;
    db.getAllSync = (...args) => {
      queries++;
      return read(...args);
    };
    const result = diary.recentPhotos!();
    assert.deepEqual(
      result.map((m) => m.id),
      ["pic2", "pic1"],
    );
    assert.equal(result[0]?.items.length, command.foods.length);
    assert.ok(queries <= 2);
  } finally {
    sqlite.close();
  }
});

test("a typed meal keeps its name and source through edits, backups and copies", () => {
  const { db, diary } = open();
  diary.save({ ...command, caption: "Laksa", recipe: true });
  const read = () => diary.list(day)[0]!;
  assert.equal(read().caption, "Laksa");
  assert.equal(diary.recentEntries?.()[0]?.caption, "Laksa");
  diary.save({
    ...command,
    ...read(),
    operation: "edit",
    foods: command.foods,
  });
  assert.equal(read().revision, 2);
  assert.equal(read().recipe, true);
  const other = open();
  restore(other.db, prepare(JSON.stringify(dump(db)), open().db));
  assert.deepEqual(other.diary.list(day), diary.list(day));
  const copy = open();
  reviewDevice(db, copy.db).apply(db);
  assert.deepEqual(copy.diary.list(day), diary.list(day));
});

test("a version 12 diary keeps its meals, photos and unfinished meal, without kinds", () => {
  const { db, diary } = open(":memory:", false);
  migrate(db, 12);
  const photo = picture(1);
  diary.save(command);
  diary.save({ ...command, id: "b", operation: "two", photo, caption: "Rice" });
  diary.unfinished!.write("draft", 5);
  const before = diary.list(day);
  migrate(db);
  assert.equal(before.length, 2);
  assert.deepEqual(diary.list(day), before);
  assert.ok(diary.list(day).every((m) => !("kind" in m)));
  assert.equal(diary.unfinished!.read()?.text, "draft");
  assert.throws(() => migrate(db, 12));
});

test("the kind of a meal survives edits, backups and copies", () => {
  const { db, diary } = open();
  diary.save({ ...command, kind: "supper" });
  const read = () => diary.list(day)[0]!;
  assert.equal(read().kind, "supper");
  const edit = { ...command, ...read(), foods: command.foods };
  diary.save({ ...edit, operation: "edit", kind: "snack" });
  assert.equal(read().kind, "snack");
  assert.throws(() =>
    diary.save({
      ...edit,
      revision: 2,
      operation: "bad",
      kind: "brunch" as "other",
    }),
  );
  const other = open();
  restore(other.db, prepare(JSON.stringify(dump(db)), open().db));
  assert.deepEqual(other.diary.list(day), diary.list(day));
  const copy = open();
  reviewDevice(db, copy.db).apply(db);
  assert.deepEqual(copy.diary.list(day), diary.list(day));
});

test("a version 14 diary and its backup open with everything kept", () => {
  const { db, diary } = open(":memory:", false);
  migrate(db, 14);
  diary.save({ ...command, kind: "lunch" });
  diary.save({
    ...command,
    id: "b",
    operation: "two",
    photo: picture(1),
    caption: "Rice",
  });
  library(db).save(order);
  const before = diary.list(day);
  const backup = JSON.stringify(dump(db));
  migrate(db);
  assert.equal(before.length, 2);
  assert.deepEqual(diary.list(day), before);
  assert.equal(JSON.stringify(dump(db)), backup);
  assert.throws(() => migrate(db, 14));
  const other = open();
  restore(other.db, prepare(backup, open().db));
  assert.deepEqual(dump(other.db), dump(db));
});

test("a meal from memory says so after edits, backups and copies", () => {
  const { db, diary } = open();
  const memory = { served: order.foods };
  diary.save({ ...command, memory });
  const read = () => diary.list(day)[0]!;
  diary.save({
    ...command,
    ...read(),
    operation: "edit",
    foods: command.foods,
  });
  assert.equal(read().revision, 2);
  assert.deepEqual(read().memory, memory);
  const other = open();
  restore(other.db, prepare(JSON.stringify(dump(db)), open().db));
  assert.deepEqual(other.diary.list(day), diary.list(day));
  const copy = open();
  reviewDevice(db, copy.db).apply(db);
  assert.deepEqual(copy.diary.list(day), diary.list(day));
});

test("a photo meal keeps its name in a list without photos, but not in exports", () => {
  const { db, diary } = open();
  const photo = picture(1);
  diary.save({ ...command, photo, caption: "Hainanese chicken rice" });
  const [meal] = diary.list(day, false);
  assert.equal(meal!.caption, "Hainanese chicken rice");
  assert.equal(meal!.photo, undefined);
  assert.equal(dump(db).meals[0]!.caption, undefined);
});
