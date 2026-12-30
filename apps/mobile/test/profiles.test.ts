import test from "node:test";
import assert from "node:assert/strict";
import {
  authenticateProfile,
  profiles,
  locationFor,
} from "../src/platform/account/profiles";
import { scanClient } from "../src/platform/account/scanClient";
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
const user = {
  id: a,
  email: "food@example.invalid",
  email_confirmed_at: "2026-12-25",
  is_anonymous: false,
};
const profile = {
  id: a,
  label: "f•••@example.invalid",
  token: "one",
  instance: "first",
};
function setup() {
  let value = "";
  return profiles({
    read: () => value,
    write: (v) => {
      value = v;
    },
  });
}
test("device and two accounts have independent keys and files, fail closed on corruption", () => {
  const local = locationFor();
  assert.equal(local.name, "daily-plate.db");
  assert.equal(local.slot, "daily-plate.database.v1");
  const all = [local, locationFor(a), locationFor(b)];
  for (const k of ["name", "slot"] as const)
    assert.equal(new Set(all.map((d) => d[k])).size, 3);
  assert.throws(() => locationFor("../other"));
  assert.throws(() =>
    profiles({ read: () => "{}", write: () => {} }).current(),
  );
});
test("logout and account switches invalidate stale refresh writes even on same-account return", () => {
  const p = setup();
  p.activate(profile);
  const old = p.vault(profile);
  old.write("rotated");
  assert.equal(p.current()?.token, "rotated");
  p.clear();
  assert.throws(() => old.write("late"));
  p.activate({ ...profile, id: b, token: "other" });
  assert.throws(() => old.read());
  assert.equal(p.current()?.token, "other");
  p.activate({ ...profile, instance: "again" });
  assert.throws(() => old.write("late"));
});
test("owner comes from the confirmed auth response and GPT consent is separate", async () => {
  const login = (u: object, allow = false) =>
    authenticateProfile(
      "sb_publishable_test",
      "name",
      "password",
      allow,
      new AbortController().signal,
      () => "first",
      async (url, init) => {
        assert.match(String(url), /auth\/v1\/token/);
        assert.equal(init?.method, "POST");
        assert.equal(init?.redirect, "error");
        return Response.json({
          user: u,
          access_token: "short",
          refresh_token: "one",
        });
      },
    );
  assert.equal((await login(user)).token, "");
  assert.deepEqual(await login(user, true), profile);
  for (const invalid of [
    { is_anonymous: true },
    { email_confirmed_at: null },
    { id: "" },
    { email: null },
  ])
    await assert.rejects(login({ ...user, ...invalid }));
});
test("a different account cannot enable scans or upload inside an account diary", async () => {
  const p = setup();
  p.activate(profile);
  let n = 0;
  const login = scanClient(
    "sb_publishable_x",
    () => crypto.randomUUID(),
    async (url) => {
      n++;
      assert.match(String(url), /auth\/v1\/token/);
      return Response.json({
        access_token: "short",
        refresh_token: "other",
        user: { ...user, id: b },
      });
    },
    p.vault(profile),
  )!;
  const signal = new AbortController().signal;
  await assert.rejects(login.resume!()!("plate", "AAAA", signal));
  assert.equal(p.current()?.token, "");
  await assert.rejects(login("x", "pw", signal));
  assert.equal(n, 2);
  assert.equal(p.current()?.id, a);
});
test("registration sends only the username and credentials, metadata never selects the database", async () => {
  const { registerProfile } = await import("../src/platform/account/profiles");
  const send: typeof fetch = async (url, init) => {
    assert.match(String(url), /auth\/v1\/signup$/);
    assert.equal(init?.redirect, "error");
    assert.deepEqual(JSON.parse(String(init?.body)), {
      email: "food@example.invalid",
      password: "synthetic violet meadow",
      data: { username: "Kai_21" },
    });
    return Response.json({});
  };
  const signup = (name: string) =>
    registerProfile(
      "sb_publishable_test",
      " food@example.invalid ",
      "synthetic violet meadow",
      name,
      new AbortController().signal,
      send,
    );
  await signup(" Kai_21 ");
  for (const name of [" ", "..", "name\nadmin", "a".repeat(31)])
    await assert.rejects(signup(name));
  const p = await authenticateProfile(
    "sb_publishable_test",
    "food",
    "synthetic",
    false,
    new AbortController().signal,
    () => "s",
    async () =>
      Response.json({
        access_token: "a",
        refresh_token: "b",
        user: { ...user, user_metadata: { id: b, username: "Kai_21" } },
      }),
  );
  assert.equal(p.id, a);
  assert.match(p.label, /Kai_21/);
});
test("cloud auth rotates without enabling GPT and scan opt-out preserves sync", async () => {
  const store = setup();
  store.activate({ ...profile, token: "", syncToken: "sync" });
  let n = 0;
  const vault = store.vault(profile);
  const client = scanClient(
    "sb_publishable_test",
    () => crypto.randomUUID(),
    async (url) => {
      assert.match(String(url), /auth\/v1\/token/);
      return Response.json({
        access_token: "session",
        refresh_token: "rotated" + ++n,
        user,
      });
    },
    vault,
  )!;
  const signal = new AbortController().signal;
  assert.equal(await client.authorize!(signal), "session");
  assert.equal(vault.read(), "");
  assert.equal(vault.readAuth(), "rotated1");
  assert.equal(client.resume!(), undefined);
  await client("a", "p", signal);
  assert.ok(client.resume!());
  client.signOut!();
  assert.equal(client.resume!(), undefined);
  assert.equal(await client.authorize!(signal), "session");
  assert.equal(client.resume!(), undefined);
  store.clear();
  await assert.rejects(client.authorize!(signal));
});

test("reject unsafe signups before sending credentials, including long repeated patterns", async () => {
  const { registerProfile } = await import("../src/platform/account/profiles");
  let calls = 0;
  for (const secret of [
    "short example",
    "Password123456789!",
    "12345678901234567890",
    "abcabcabcabcabc",
    "Kai_Test_Person123",
    "testaddress@example.org",
    "                ",
  ]) {
    await assert.rejects(
      registerProfile(
        "sb_publishable_test",
        "testaddress@example.org",
        secret,
        "Kai_Test_Person",
        new AbortController().signal,
        async () => {
          calls++;
          return Response.json({});
        },
      ),
    );
  }
  assert.equal(calls, 0);
});
