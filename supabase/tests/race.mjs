import { Client } from "pg";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Disposable, empty test cluster only. All data is synthetic.
const host = process.env.PGHOST;
assert.ok(host === "127.0.0.1" || host?.startsWith("/"), "Set a local PGHOST");
const clients = Array.from(
  { length: 3 },
  () => new Client({ host, database: "postgres" }),
);
const [admin, a, b] = clients;
try {
  await Promise.all(clients.map((c) => c.connect()));
  await admin.query(
    "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);",
  );
  for (const file of [
    "20261225113449_plate_access",
    "20261226010851_scan_ledger",
    "20261226063905_pilot_daily_limit",
  ])
    await admin.query(
      await readFile(
        new URL("../migrations/" + file + ".sql", import.meta.url),
        "utf8",
      ),
    );
  await admin.query(
    "update plate_private.scan_policy set enabled=true,model='fixture',bound=10000; insert into auth.users values(gen_random_uuid()),(gen_random_uuid()); insert into plate_private.scan_access(user_id) select id from auth.users",
  );
  const [one, two] = (await admin.query("select id from auth.users")).rows.map(
    (r) => r.id,
  );
  // Exercise both owner contexts on independent connections, with all
  // historical grants and default privileges from the earlier migrations.
  await admin.query(`
    alter table auth.users add column is_anonymous boolean default false,
      add column email_confirmed_at timestamptz default now(),
      add column deleted_at timestamptz, add column banned_until timestamptz;
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);
    create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims')::jsonb$$;
    create function auth.uid() returns uuid language sql as $$select (auth.jwt()->>'sub')::uuid$$;`);
  await admin.query(
    await readFile(
      new URL(
        "../migrations/20261227083714_active_identity.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await admin.query(
    await readFile(
      new URL(
        "../migrations/20261227083724_encrypted_sync.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await admin.query(
    await readFile(
      new URL(
        "../migrations/20261228234253_account_scan_limits.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await admin.query(
    await readFile(
      new URL("../migrations/20261231060000_sync_parts.sql", import.meta.url),
      "utf8",
    ),
  );
  const sessions = [randomUUID(), randomUUID()];
  await admin.query(
    "insert into auth.sessions(id,user_id) values ($1,$2),($3,$4)",
    [sessions[0], one, sessions[1], two],
  );
  async function bind(client, sub, session_id) {
    await client.query("set role authenticated");
    await client.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub, session_id }),
    ]);
  }
  const identity = async (client) =>
    (
      await client.query({
        name: "active_identity",
        text: "select public.plate_identity() as id",
      })
    ).rows[0].id;
  const both = () => Promise.all([identity(a), identity(b)]);
  await Promise.all([bind(a, one, sessions[0]), bind(b, two, sessions[1])]);
  assert.deepEqual(await both(), [one, two]);
  const quota = async (client) =>
    (await client.query("select public.plate_scan_quota() as result")).rows[0]
      .result;
  assert.deepEqual(await quota(a), { limit: 30, used: 0 });
  await assert.rejects(
    a.query("update plate_private.scan_access set daily_limit=60"),
    { code: "42501" },
  );
  await assert.rejects(
    admin.query("update plate_private.scan_access set daily_limit=0"),
    { code: "23514" },
  );
  await admin.query(
    "update plate_private.scan_access set daily_limit=60 where user_id=$1",
    [two],
  );
  assert.deepEqual(await quota(b), { limit: 60, used: 0 });
  assert.deepEqual(await quota(a), { limit: 30, used: 0 });
  const cloud = (client, action = "read", expected = -1, payload = null) =>
    client
      .query("select public.plate_sync($1,$2,$3) as result", [
        action,
        expected,
        payload,
      ])
      .then((r) => r.rows[0].result);
  const blob = Buffer.from("DPLATE02" + "a".repeat(64)).toString("base64");
  await assert.rejects(a.query("select * from plate_private.diary_sync"), {
    code: "42501",
  });
  await assert.rejects(cloud(a, "write", 0, "plaintext"), { code: "22023" });
  assert.equal((await cloud(a, "write", 0, blob)).revision, 1);
  assert.equal((await cloud(b)).revision, 0);
  assert.equal((await cloud(a)).payload, blob);
  assert.equal((await cloud(a, "read", 1)).payload, null);
  await bind(b, one, sessions[0]);
  const race = await Promise.all([
    cloud(a, "write", 1, blob),
    cloud(b, "write", 1, blob),
  ]);
  assert.equal(race.filter((r) => r.status === "stale").length, 1);
  assert.equal((await cloud(a, "erase", 1)).status, "stale");
  assert.equal((await cloud(a, "erase", 2)).epoch, 1);
  assert.equal((await cloud(b, "write", 2, blob)).status, "stale");
  assert.equal((await cloud(b)).payload, null);
  assert.equal((await cloud(b, "write", 3, blob)).epoch, 1);
  // Photo bundles, starting from revision 4 with two connections on one account.
  const part = (client, action, expected = null, id = null, body = null) =>
    client
      .query("select public.plate_part($1,$2,$3,$4) as result", [
        action,
        expected,
        id,
        body,
      ])
      .then((r) => r.rows[0].result);
  const commit = (client, expected, ids, body = blob) =>
    client
      .query("select public.plate_commit($1,$2,$3) as result", [
        expected,
        body,
        ids,
      ])
      .then((r) => r.rows[0].result);
  const large = Buffer.concat([
    Buffer.from("DPLATE02"),
    Buffer.alloc(2_100_000, 7),
  ]).toString("base64");
  const [x, y, z] = [randomUUID(), randomUUID(), randomUUID()];
  await assert.rejects(a.query("select * from plate_private.diary_parts"), {
    code: "42501",
  });
  for (const body of ["plaintext", large + large, null])
    await assert.rejects(part(a, "write", 4, x, body), { code: "22023" });
  assert.equal((await part(a, "write", 3, x, large)).status, "stale");
  for (const id of [x, y])
    assert.equal((await part(a, "write", 4, id, large)).status, "ok");
  assert.equal((await part(b, "read", null, x)).payload, large);
  assert.deepEqual((await part(b, "list")).parts.sort(), [x, y].sort());
  assert.equal((await commit(a, 4, [x, z])).status, "stale");
  assert.equal((await part(a, "list")).parts.length, 2);
  const commits = await Promise.all([commit(a, 4, [x]), commit(b, 4, [x, y])]);
  assert.equal(commits.filter((r) => r.status === "stale").length, 1);
  assert.equal((await commit(a, 5, [x])).revision, 6);
  assert.deepEqual((await part(a, "list")).parts, [x]);
  // Another account sees nothing and can't name this account's bundle.
  await bind(b, two, sessions[1]);
  assert.deepEqual((await part(b, "list")).parts, []);
  assert.equal((await part(b, "read", null, x)).status, "stale");
  assert.equal((await commit(b, 0, [x])).status, "stale");
  await admin.query(
    "insert into plate_private.diary_parts select $1,gen_random_uuid(),convert_to(repeat('x',2900000),'UTF8') from generate_series(1,69)",
    [two],
  );
  assert.equal((await part(b, "write", 0, z, large)).status, "full");
  await admin.query("delete from plate_private.diary_parts where owner=$1", [
    two,
  ]);
  await bind(b, one, sessions[0]);
  const [erased, late] = await Promise.all([
    cloud(a, "erase", 6),
    part(b, "write", 6, y, large),
  ]);
  assert.equal(erased.epoch, 2);
  assert.ok(["ok", "stale"].includes(late.status));
  assert.deepEqual((await part(a, "list")).parts, []);
  assert.equal((await part(b, "write", 6, z, large)).status, "stale");
  console.log("Passed photo bundle isolation, limits, commits and erasure");
  await bind(b, two, sessions[1]);
  assert.equal((await cloud(b)).revision, 0);
  await admin.query("delete from auth.sessions where user_id=$1", [one]);
  assert.deepEqual(await both(), [null, two]);
  assert.equal(await quota(a), null);
  await assert.rejects(cloud(a), { code: "42501" });
  await assert.rejects(part(a, "list"), { code: "42501" });
  await assert.rejects(commit(a, 7, []), { code: "42501" });
  await bind(a, one, sessions[1]);
  assert.deepEqual(await both(), [null, two]);
  await assert.rejects(a.query("select * from plate_private.scan_access"), {
    code: "42501",
  });
  console.log(
    "Passed concurrent identities, independent revocation and private access checks",
  );
  for (const c of [a, b]) await c.query("reset role; set role service_role");
  const claim = async (client, user, id = randomUUID()) =>
    (
      await client.query(
        "select public.reserve_scan($1,$2,'fixture',10000) as result",
        [user, id],
      )
    ).rows[0].result;
  const ticket = randomUUID();
  assert.deepEqual(
    (await Promise.all([claim(a, one, ticket), claim(b, one, ticket)])).sort(),
    ["duplicate", "reserved"],
  );
  for (let n = 1; n < 29; n++) assert.equal(await claim(a, one), "reserved");
  assert.deepEqual((await Promise.all([claim(a, one), claim(b, one)])).sort(), [
    "daily",
    "reserved",
  ]);
  for (let n = 0; n < 59; n++) assert.equal(await claim(a, two), "reserved");
  assert.deepEqual((await Promise.all([claim(a, two), claim(b, two)])).sort(), [
    "daily",
    "reserved",
  ]);
  await bind(b, two, sessions[1]);
  assert.deepEqual(await quota(b), { limit: 60, used: 60 });
  await b.query("reset role; set role service_role");
  await assert.rejects(
    b.query("update plate_private.scan_access set daily_limit=60"),
    { code: "42501" },
  );
  await admin.query(
    "update plate_private.scan_access set daily_limit=30 where user_id=$1",
    [two],
  );
  assert.equal(await claim(a, two), "daily");
  await admin.query(
    "update plate_private.scan_access set daily_limit=60 where user_id=$1",
    [one],
  );
  assert.equal(await claim(a, one), "reserved");
  await admin.query("update plate_private.scan_months set committed=4990000");
  assert.deepEqual((await Promise.all([claim(a, one), claim(b, one)])).sort(), [
    "budget",
    "reserved",
  ]);
  console.log("Passed simultaneous duplicate, daily and monthly reservations");
} finally {
  await Promise.all(clients.map((c) => c.end()));
}
