import test from "node:test";
import assert from "node:assert/strict";
import type { Profile } from "@diary/core";
import { open } from "./fixture";
import { migrate } from "../../src/platform/storage/database";
import {
  personStore,
  profileStore,
  targets,
} from "../../src/platform/storage/records";
import {
  dump,
  dumpPlain,
  prepare,
  restore,
} from "../../src/platform/backup/backup";
import { previewRestore, snapshot } from "../../src/platform/backup/portable";
import { outline } from "../../src/platform/backup/outline";
import { reconcile, type Copy } from "../../src/platform/sync/merge";

const me: Profile = {
  birthYear: 1996,
  heightCm: 170,
  weightKg: 65.5,
  sex: "unspecified",
  activity: "moderate",
  aim: "maintain",
  care: false,
};
function seeded(profile?: Profile) {
  const store = open();
  if (profile) profileStore(store.db).save(profile);
  targets(store.db).set({
    day: "2026-12-01",
    pins: [],
    limits: {},
    targets: { energy: 2000 },
  });
  return store;
}

test("a profile is saved, replaced, checked and deleted without touching goals", () => {
  const { db } = seeded();
  const store = profileStore(db);
  assert.equal(store.read(), undefined);
  store.save(me);
  store.save({ ...me, weightKg: 64 });
  assert.equal(store.read()?.weightKg, 64);
  assert.throws(() => store.save({ ...me, weightKg: NaN }));
  assert.throws(() => store.save({ ...me, heightCm: 17 }));
  assert.equal(store.read()?.weightKg, 64);
  store.remove();
  assert.equal(store.read(), undefined);
  assert.equal(targets(db).effective("2026-12-02").targets.energy, 2000);
});

test("a diary from Build 33 upgrades with its goals and no profile", () => {
  const { db } = open(":memory:", false);
  migrate(db, 7);
  db.runSync(
    "INSERT INTO goals VALUES (?,?)",
    "2026-12-01",
    JSON.stringify({ day: "2026-12-01", targets: { energy: 1900 } }),
  );
  migrate(db);
  assert.equal(profileStore(db).read(), undefined);
  assert.equal(targets(db).effective("2026-12-02").targets.energy, 1900);
});

test("encrypted backups carry the profile and plain exports never do", () => {
  const { db } = seeded(me);
  assert.deepEqual(dump(db).profile, me);
  assert.doesNotMatch(JSON.stringify(dumpPlain(db)), /profile|weightKg|65\.5/);
  const other = seeded({ ...me, weightKg: 80 });
  const preview = previewRestore(other.db, open().db, snapshot(db));
  assert.equal(preview.profile, true);
  preview.apply();
  assert.deepEqual(profileStore(other.db).read(), me);
  assert.equal(snapshot(other.db), snapshot(db));
});

test("restoring a file without a profile keeps the one on this phone", () => {
  const older = seeded();
  const phone = seeded(me);
  restore(phone.db, prepare(JSON.stringify(dumpPlain(older.db)), open().db));
  assert.deepEqual(profileStore(phone.db).read(), me);
  const preview = previewRestore(phone.db, open().db, snapshot(older.db));
  assert.equal(preview.profile, false);
  preview.apply();
  assert.deepEqual(profileStore(phone.db).read(), me);
});

test("sync merges a profile, carries deletion and asks about two edits", () => {
  const contents = (p?: Profile) => outline(seeded(p).db);
  const copy = (p?: Profile): Copy => ({ data: contents(p), removed: [] });
  const heavier = { ...me, weightKg: 70 };
  const lighter = { ...me, weightKg: 60 };
  const merged = (base: Copy | undefined, phone?: Profile, cloud?: Profile) =>
    reconcile(base, contents(phone), copy(cloud));
  assert.deepEqual(merged(copy(), me).copy.data.records.profile, me);
  assert.deepEqual(merged(copy(), undefined, me).copy.data.records.profile, me);
  assert.deepEqual(
    merged(copy(me), me, heavier).copy.data.records.profile,
    heavier,
  );
  const gone = merged(copy(me), undefined, me);
  assert.equal(gone.copy.data.records.profile, undefined);
  assert.deepEqual(gone.copy.removed, ["profile:me"]);
  assert.equal(gone.conflicts.length, 0);
  assert.deepEqual(merged(copy(me), heavier, lighter).conflicts, [
    "profile. On this phone: 170 cm, 70 kg. In the cloud: 170 cm, 60 kg",
  ]);
});

test("a name is tidied, kept through a restore, and in no backup or sync copy", () => {
  const { db } = seeded(me);
  const before = JSON.stringify([dump(db), snapshot(db)]);
  const person = personStore(db);
  assert.equal(person.name(), undefined);
  person.greet("2027-01-01");
  person.rename("  \u674e  Kelvin ");
  assert.equal(person.name(), "\u674e Kelvin");
  assert.equal(person.greeted(), undefined, "a new name is greeted again");
  person.greet("2027-01-01");
  assert.equal(JSON.stringify([dump(db), snapshot(db)]), before);
  restore(db, prepare(JSON.stringify(dumpPlain(seeded().db)), open().db));
  assert.equal(person.name(), "\u674e Kelvin");
  person.rename("");
  assert.equal(person.name(), undefined);
});
