import test from "node:test";
import assert from "node:assert/strict";
import { hash, open, picture } from "./fixture";
import {
  library,
  profileStore,
  targets,
} from "../../src/platform/storage/records";
import {
  syncEngine,
  type Exchange,
  type Parts,
} from "../../src/platform/sync/engine";
import { snapshot } from "../../src/platform/backup/portable";
import { encode } from "jpeg-js";
const day = "2026-12-01",
  foods = [{ name: "rice", amount: 100, basis: 100, values: { energy: 130 } }];
const photo = encode({
  width: 224,
  height: 224,
  data: Buffer.alloc(224 * 224 * 4, 121),
}).data.toString("base64");
function meal(
  store: ReturnType<typeof open>,
  id: string,
  amount = 100,
  revision = 0,
) {
  store.diary.save({
    id,
    revision,
    day,
    createdAt: "2026-12-01T03:00:00Z",
    operation: crypto.randomUUID(),
    zone: "Asia/Singapore",
    foods: [{ ...foods[0]!, amount }],
    photo,
    caption: "Rice",
    labels: [{ point: { x: 31, y: 62 }, uncertain: false }],
  });
}
function setup() {
  const server = { revision: 0, epoch: 0, payload: null as string | null };
  const exchange: Exchange = async (action, expected, body) => {
    if (action === "read")
      return {
        ...server,
        payload: expected === server.revision ? null : server.payload,
      };
    if (expected !== server.revision) throw Error("stale");
    server.revision++;
    if (action === "erase") server.epoch++;
    server.payload = body;
    return { ...server, payload: null };
  };
  const held = new Map<string, string>();
  const traffic = { sent: 0, received: 0, writes: 0 };
  const parts: Parts = {
    list: async () => [...held.keys()],
    read: async (id) => {
      const body = held.get(id);
      if (!body) throw Error("stale");
      traffic.received += body.length;
      return body;
    },
    write: async (id, expected, body) => {
      if (expected !== server.revision) throw Error("stale");
      traffic.sent += body.length;
      traffic.writes++;
      held.set(id, body);
    },
    commit: async (expected, body, ids) => {
      if (expected !== server.revision || !ids.every((id) => held.has(id)))
        throw Error("stale");
      traffic.sent += body.length;
      for (const id of [...held.keys()]) if (!ids.includes(id)) held.delete(id);
      server.revision++;
      server.payload = body;
      return { ...server, payload: null };
    },
  };
  const device = (owner = "a", rpc = exchange, store = parts) => {
    const local = open();
    const engine = syncEngine(
      local.db,
      owner,
      rpc,
      store,
      {
        seal: async (text, password) => JSON.stringify([password, text]),
        open: async (cipher, password) => {
          const [pw, text] = JSON.parse(cipher);
          if (pw !== password) throw Error("wrong");
          return text;
        },
      },
      hash,
      () => crypto.randomUUID(),
    );
    return {
      ...local,
      engine,
      run: (password = "testing only") =>
        engine.run(password, new AbortController().signal),
    };
  };
  return { server, exchange, device, parts, held, traffic };
}
test("two offline diaries converge with photos, orders, prices, goals and per-record deletes", async () => {
  const { device, server } = setup(),
    a = device(),
    b = device();
  meal(a, "a");
  meal(b, "b");
  library(a.db).save({
    id: "o",
    version: 1,
    title: "Rice",
    foods,
    photo,
    purchase: { kind: "estimated", currency: "SGD", cents: 350 },
  });
  targets(b.db).set({
    day,
    pins: ["protein"],
    targets: { energy: 2000 },
    limits: {},
  });
  await a.run();
  await b.run();
  await a.run();
  assert.equal(snapshot(a.db), snapshot(b.db));
  assert.equal(a.diary.list(day).length, 2);
  assert.equal(library(b.db).list()[0]?.photo, photo);
  assert.deepEqual(b.diary.list(day)[0]?.labels?.[0]?.point, { x: 31, y: 62 });
  assert.equal(targets(a.db).history().length, 1);
  const v = server.revision;
  await a.run();
  assert.equal(server.revision, v);
  a.diary.remove("delete", "a", 1);
  library(a.db).remove("o", 1);
  await a.run();
  await b.run();
  assert.equal(b.diary.list(day).length, 1);
  assert.deepEqual(library(b.db).list(), []);
});
test("edit versus delete waits for a choice, preserving unrelated entries", async () => {
  const { device } = setup(),
    a = device(),
    b = device();
  meal(a, "a");
  await a.run();
  await b.run();
  a.diary.remove("d", "a", 1);
  await a.run();
  meal(b, "a", 240, 1);
  meal(b, "b");
  const result = await b.run();
  assert.equal(result.kind, "conflict");
  if (result.kind !== "conflict") throw Error();
  assert.equal(b.diary.list(day).length, 2);
  await b.engine.run("testing only", new AbortController().signal, {
    ...result,
    choice: "cloud",
  });
  await a.run();
  assert.deepEqual(
    a.diary.list(day).map((m) => m.id),
    ["b"],
  );
});
test("wrong key, swapped account and replay fail without replacing the diary", async () => {
  const { server, device } = setup(),
    a = device(),
    b = device(),
    c = device("other");
  meal(a, "a");
  await a.run();
  const old = server.payload;
  await assert.rejects(b.run("incorrect"));
  await assert.rejects(c.run());
  assert.equal(b.diary.list(day).length, 0);
  meal(a, "b");
  await a.run();
  server.payload = old;
  await assert.rejects(b.run());
});
test("cloud erase preserves local files and blocks stale clients even after re-enrollment", async () => {
  const { server, device } = setup(),
    a = device(),
    b = device();
  meal(a, "a");
  await a.run();
  await b.run();
  await a.engine.erase(new AbortController().signal);
  assert.equal(server.payload, null);
  assert.equal(a.diary.list(day).length, 1);
  assert.equal((await b.run()).kind, "erased");
  const c = device();
  meal(c, "c");
  await c.run();
  assert.equal((await b.run()).kind, "erased");
  assert.equal(b.diary.list(day)[0]?.id, "a");
});
test("a lost write response and a later offline deletion cannot resurrect a meal", async () => {
  const { device, exchange, server } = setup();
  let drop = true;
  const a = device("a", async (...args) => {
    const head = await exchange(...args);
    if (args[0] === "write" && drop) {
      drop = false;
      throw Error("offline");
    }
    return head;
  });
  meal(a, "lost");
  await assert.rejects(a.run(), /offline/);
  assert.equal(server.revision, 1);
  a.diary.remove("remove", "lost", 1);
  await a.run();
  const b = device();
  await b.run();
  assert.deepEqual(b.diary.list(day), []);
});
test("a stale conflict choice cannot replace a newer edit and local choice keeps independent updates", async () => {
  const { device } = setup(),
    a = device(),
    b = device();
  meal(a, "x");
  await a.run();
  await b.run();
  meal(a, "x", 180, 1);
  meal(b, "x", 200, 1);
  await a.run();
  const first = await b.run();
  if (first.kind !== "conflict") throw Error();
  meal(a, "y");
  await a.run();
  const second = await b.engine.run(
    "testing only",
    new AbortController().signal,
    { ...first, choice: "cloud" },
  );
  assert.equal(second.kind, "conflict");
  if (second.kind !== "conflict") throw Error();
  await b.engine.run("testing only", new AbortController().signal, {
    ...second,
    choice: "phone",
  });
  await a.run();
  assert.equal(a.diary.list(day).length, 2);
  assert.equal(
    a.diary.list(day).find((m) => m.id === "x")?.items[0]?.amount,
    200,
  );
});
test("writes during network reads, cancellation and local rollback leave the current diary intact", async () => {
  const { device, exchange } = setup(),
    a = device();
  meal(a, "a");
  await a.run();
  const b = device("a", async (...args) => {
    const head = await exchange(...args);
    meal(b, "b");
    return head;
  });
  await assert.rejects(b.run());
  assert.equal(b.diary.list(day)[0]?.id, "b");
  const c = device();
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(c.engine.run("testing only", abort.signal));
  assert.equal(c.diary.list(day).length, 0);
  c.db.execSync(
    "CREATE TRIGGER fail BEFORE INSERT ON sync_state BEGIN SELECT RAISE(ABORT,'full'); END",
  );
  await assert.rejects(c.run(), /full/);
  assert.equal(c.diary.list(day).length, 0);
});

test("two photo diaries converge after radio loss, lost ACK, and a stale delayed upload", async () => {
  const { exchange, server, device } = setup();
  let fault = "offline";
  const b = device();
  const a = device("a", async (...args) => {
    await new Promise((resolve) => setTimeout(resolve, 3));
    if (fault === "offline") throw Error("no network");
    if (args[0] === "write" && fault === "slow") {
      meal(b, "remote", 190);
      await b.run();
    }
    const result = await exchange(...args);
    if (args[0] === "write" && fault === "ack") throw Error("lost ACK");
    return result;
  });
  meal(a, "local");
  await assert.rejects(a.run(), /no network/);
  assert.equal(server.revision, 0);
  fault = "ack";
  await assert.rejects(a.run(), /lost ACK/);
  await b.run();
  assert.equal(b.diary.list(day)[0]?.photo, photo);
  meal(a, "second");
  fault = "slow";
  await assert.rejects(a.run(), /stale/);
  assert.equal(a.diary.list(day).length, 2);
  fault = "ok";
  await a.run();
  await b.run();
  assert.equal(snapshot(a.db), snapshot(b.db));
  assert.equal(b.diary.list(day).length, 3);
  const revision = server.revision;
  await a.run();
  assert.equal(server.revision, revision);
  fault = "ack";
  a.diary.remove("delete", "local", 1);
  await assert.rejects(a.run(), /lost ACK/);
  meal(b, "remote", 210, 1);
  await b.run();
  fault = "ok";
  await a.run();
  assert.equal(snapshot(a.db), snapshot(b.db));
  assert.deepEqual(
    a.diary
      .list(day)
      .map((m) => m.id)
      .sort(),
    ["remote", "second"],
  );
  assert.equal(
    a.diary.list(day).find((m) => m.id === "remote")?.items[0]?.amount,
    210,
  );
});

test("a profile saved on one phone reaches the account's other phone, both ways", async () => {
  const { device } = setup(),
    a = device(),
    b = device();
  await a.run();
  await b.run();
  const profile = {
    birthYear: 1996,
    heightCm: 170,
    weightKg: 65,
    sex: "male",
    activity: "moderate",
    aim: "cut",
    care: false,
  } as const;
  profileStore(a.db).save(profile);
  targets(a.db).set({ day, pins: [], limits: {}, targets: { energy: 2000 } });
  await a.run();
  await b.run();
  assert.deepEqual(profileStore(b.db).read(), profile);
  assert.equal(targets(b.db).effective(day).targets.energy, 2000);
  profileStore(b.db).save({ ...profile, weightKg: 63, aim: "recomp" });
  await b.run();
  const back = await a.run();
  assert.equal(back.kind, "ok");
  assert.equal(profileStore(a.db).read()?.aim, "recomp");
  assert.equal(profileStore(a.db).read()?.weightKg, 63);
  profileStore(a.db).remove();
  await a.run();
  await b.run();
  assert.equal(profileStore(b.db).read(), undefined);
});

const photos = Array.from({ length: 150 }, (_, i) => picture(i));
function fill(store: ReturnType<typeof open>, from: number, to: number) {
  for (let i = from; i < to; i++)
    store.diary.save({
      id: "p" + i,
      revision: 0,
      day,
      createdAt: "2026-12-01T03:00:00Z",
      operation: crypto.randomUUID(),
      zone: "Asia/Singapore",
      foods,
      photo: photos[i]!,
    });
}
const same = async (a: ReturnType<typeof open>, b: ReturnType<typeof open>) => {
  const read = (s: typeof a) =>
    JSON.stringify([
      s.db.getAllSync("SELECT * FROM meal_photos ORDER BY meal"),
      s.diary.list(day, false),
    ]);
  assert.equal(await hash(read(a)), await hash(read(b)));
};
test("a diary past one message syncs in bundles and an edit doesn't resend them", async () => {
  const { device, held, traffic, server } = setup(),
    a = device(),
    b = device();
  fill(a, 0, 20);
  await a.run();
  assert.equal(held.size, 0, "a small diary stays readable by Build 36");
  fill(a, 20, 149);
  await a.run();
  const total = traffic.sent;
  assert.ok(total > 4_000_000 && held.size > 2);
  await b.run();
  await same(a, b);
  // A weight change sends records only, and the other phone keeps its photos.
  traffic.sent = traffic.received = 0;
  b.diary.save({
    id: "p3",
    revision: 1,
    day,
    createdAt: "2026-12-01T03:00:00Z",
    operation: "edit",
    zone: "Asia/Singapore",
    foods: [{ ...foods[0]!, amount: 250 }],
    photo: photos[3]!,
  });
  await b.run();
  await a.run();
  assert.ok(traffic.sent < 200_000);
  assert.equal(traffic.received, 0);
  await same(a, b);
  // A new photo sends at most one bundle.
  traffic.writes = 0;
  fill(a, 149, 150);
  await a.run();
  await b.run();
  assert.equal(traffic.writes, 1);
  await same(a, b);
  // A deleted photo leaves the cloud.
  a.diary.remove("gone", "p0", 1);
  await a.run();
  assert.ok(![...held.values()].some((v) => v.includes(photos[0]!)));
  await b.run();
  await same(a, b);
  const { revision } = server;
  await a.run();
  assert.equal(server.revision, revision);
  assert.deepEqual(a.db.getAllSync("SELECT digest FROM photo_inbox"), []);
});
test("an interrupted large upload and download carry on where they stopped", async () => {
  const { device, parts, exchange, traffic } = setup();
  let allowed = 1;
  const flaky: Parts = {
    ...parts,
    write: async (...args) => {
      if (!allowed--) throw Error("offline");
      return parts.write(...args);
    },
    read: async (...args) => {
      if (!allowed--) throw Error("offline");
      return parts.read(...args);
    },
  };
  const a = device("a", exchange, flaky),
    b = device("a", exchange, flaky);
  fill(a, 0, 150);
  await assert.rejects(a.run(), /offline/);
  allowed = 99;
  await a.run();
  const sent = traffic.writes;
  assert.ok(sent > 2);
  allowed = 1;
  await assert.rejects(b.run(), /offline/);
  assert.equal(b.diary.list(day).length, 0, "nothing is half restored");
  allowed = sent - 1;
  await b.run();
  assert.equal(allowed, 0);
  await same(a, b);
});
test("altered or swapped bundles never reach the diary", async () => {
  const { device, held } = setup(),
    a = device();
  fill(a, 0, 150);
  await a.run();
  const [first, second] = [...held.keys()];
  const original = held.get(first!)!;
  for (const bad of [
    held.get(second!)!,
    original.replace(photos[0]!, photos[1]!),
  ]) {
    assert.notEqual(bad, original);
    held.set(first!, bad);
    const b = device();
    await assert.rejects(b.run());
    assert.equal(b.diary.list(day).length, 0);
  }
});
test("a phone that last synced with Build 36 continues without conflicts", async () => {
  const { device, server } = setup(),
    a = device(),
    b = device();
  meal(a, "a");
  meal(a, "b");
  // Build 36 stored and sent the complete snapshot, photos included.
  const copy = { data: JSON.parse(snapshot(a.db)), removed: [] };
  server.revision = 1;
  server.payload = JSON.stringify([
    "testing only",
    JSON.stringify({ format: 1, owner: "a", revision: 1, epoch: 0, ...copy }),
  ]);
  a.db.runSync(
    "INSERT INTO sync_state(id,revision,epoch,base) VALUES(1,1,0,?)",
    JSON.stringify(copy),
  );
  assert.deepEqual(await a.run(), { kind: "ok", changed: false });
  assert.equal(server.revision, 1);
  await b.run();
  a.diary.remove("x", "a", 1);
  await a.run();
  assert.equal((await b.run()).kind, "ok");
  assert.deepEqual(
    b.diary.list(day).map((m) => m.id),
    ["b"],
  );
});

test("a meal moved to another part of the day reaches the other phone", async () => {
  const { device } = setup(),
    a = device(),
    b = device();
  meal(a, "a");
  await a.run();
  await b.run();
  const { items, ...rest } = b.diary.list(day)[0]!;
  assert.equal(rest.kind, undefined);
  b.diary.save({ ...rest, operation: "move", kind: "dinner", foods });
  await b.run();
  await a.run();
  assert.equal(a.diary.list(day)[0]!.kind, "dinner");
  assert.deepEqual(a.diary.list(day), b.diary.list(day));
});
