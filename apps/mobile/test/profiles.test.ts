import test from "node:test";
import assert from "node:assert/strict";
import {
  authenticateProfile,
  profiles,
  locationFor,
} from "../src/platform/profiles";
import { scanClient } from "../src/platform/scanClient";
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
