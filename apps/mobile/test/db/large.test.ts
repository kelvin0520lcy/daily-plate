import test from "node:test";
import assert from "node:assert/strict";
import { hash, open, picture } from "./fixture";
import {
  library,
  profileStore,
  targets,
} from "../../src/platform/storage/records";
import {
  readLarge,
  writeLarge,
  type Codec,
  type Reader,
} from "../../src/platform/backup/large";
import { TooLarge } from "../../src/platform/backup/backup";
import { snapshot } from "../../src/platform/backup/portable";

const day = "2026-12-25",
  password = "synthetic passphrase";
const foods = [
  { name: "Rice", amount: 110, basis: 100, values: { energy: 130 } },
];
// The real cipher has its own checks. This one only has to reject changes.
const codec: Codec = {
  seal: async (text, secret) =>
    new TextEncoder().encode((await hash(secret + text)) + text),
  open: async (bytes, secret) => {
    const text = new TextDecoder().decode(bytes);
    if ((await hash(secret + text.slice(64))) !== text.slice(0, 64))
      throw Error("Wrong passphrase");
    return text.slice(64);
  },
};
const photos = Array.from({ length: 420 }, (_, i) => picture(i));
function seed(count: number) {
  const store = open();
  for (let i = 0; i < count; i++)
    store.diary.save({
      id: "m" + i,
      day,
      revision: 0,
      createdAt: "2026-12-25T03:00:00Z",
      zone: "Asia/Singapore",
      operation: "receipt" + i,
      foods,
      photo: photos[i]!,
      ...(i % 2 && { caption: "饭 " + i }),
      ...(i % 3 === 0 && {
        labels: [{ point: { x: 12, y: 85 }, uncertain: true }],
      }),
    });
  const lib = library(store.db);
  lib.save({ id: "s", version: 1, title: "Lunch", foods });
  lib.save({ id: "s", version: 2, title: "Rice", foods, photo: photos[0]! });
  targets(store.db).set({
    day,
    pins: ["protein"],
    limits: { SGD: 500 },
    targets: { energy: 2000 },
  });
  return store;
}
async function save(db: ReturnType<typeof open>["db"]) {
  const pieces: Uint8Array[] = [];
  await writeLarge(
    db,
    codec,
    password,
    hash,
    () => crypto.randomUUID(),
    async (bytes) => void pieces.push(bytes),
  );
  return pieces;
}
const reader = (bytes: Uint8Array): Reader => {
  let at = 0;
  return {
    size: bytes.length,
    next: async (n) => bytes.slice(at, (at += n)),
  };
};
const restore = (
  db: ReturnType<typeof open>["db"],
  bytes: Uint8Array,
  secret = password,
) => readLarge(db, open().db, codec, secret, hash, reader(bytes));
const state = (db: ReturnType<typeof open>["db"]) =>
  hash(
    JSON.stringify(
      [
        "meals",
        "meal_items",
        "nutrient_snapshots",
        "meal_photos",
        "order_photos",
        "saved_orders",
        "goals",
        "profile",
        "operation_receipts",
        "photo_inbox",
      ].map((t) =>
        db
          .getAllSync(`SELECT * FROM ${t}`)
          .map((r) => JSON.stringify(r))
          .sort(),
      ),
    ),
  );

test("a diary past 16 MB is saved in pieces and restored exactly", async () => {
  const a = seed(420);
  assert.throws(() => snapshot(a.db), TooLarge);
  const pieces = await save(a.db);
  const file = Buffer.concat(pieces);
  assert.ok(file.length > 16_000_052);
  assert.ok(pieces.every((p) => p.length < 9_000_000));
  // The phone being restored has other meals, and one with the same ID.
  const b = seed(1);
  b.diary.save({
    id: "extra",
    day,
    revision: 0,
    createdAt: "2026-12-25T03:00:00Z",
    zone: "Asia/Singapore",
    operation: "extra",
    foods,
    photo: photos[5]!,
  });
  const profile = {
    birthYear: 1996,
    heightCm: 170,
    weightKg: 65,
    sex: "male",
    activity: "moderate",
    aim: "cut",
    care: false,
  } as const;
  profileStore(b.db).save(profile);
  const preview = await restore(b.db, file);
  assert.equal(preview.count, 420);
  assert.equal(preview.photos, 421);
  assert.equal(preview.current?.count, 2);
  assert.equal(b.diary.list(day).length, 2, "nothing changes before a yes");
  preview.apply();
  assert.deepEqual(profileStore(b.db).read(), profile);
  profileStore(b.db).remove();
  assert.equal(await state(b.db), await state(a.db));
  assert.throws(() => preview.apply(), /Expired/);
});
test("damaged files, cancelled previews and failed writes leave the diary alone", async () => {
  const a = seed(250),
    b = seed(2);
  const pieces = await save(a.db);
  const file = Buffer.concat(pieces);
  // Name the current photos first, so only a real change alters the state.
  (await restore(b.db, file)).discard();
  const before = await state(b.db);
  const [magic, head, one, two, ...rest] = pieces;
  const flipped = Buffer.from(file);
  flipped[file.length - 500]! ^= 1;
  for (const bad of [
    file.subarray(0, -1),
    Buffer.concat([file, Buffer.from("extra")]),
    Buffer.concat(pieces.slice(0, -1)),
    Buffer.concat([magic!, head!, two!, one!, ...rest]),
    flipped,
  ]) {
    await assert.rejects(restore(b.db, bad));
    assert.equal(await state(b.db), before);
  }
  await assert.rejects(restore(b.db, file, "another passphrase"));
  assert.equal(await state(b.db), before);
  const pending = await restore(b.db, file);
  b.db.execSync(
    "CREATE TEMP TRIGGER fail BEFORE INSERT ON meal_photos BEGIN SELECT RAISE(ABORT,'out of space'); END",
  );
  assert.throws(() => pending.apply());
  assert.equal(b.diary.list(day).length, 2);
  b.db.execSync("DROP TRIGGER fail");
  const stale = await restore(b.db, file);
  b.diary.remove("delete", "m0", 1);
  assert.throws(() => stale.apply(), /Expired/);
  assert.equal(b.diary.list(day).length, 1);
});
