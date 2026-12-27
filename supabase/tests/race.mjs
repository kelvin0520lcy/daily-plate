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
    "update plate_private.scan_policy set enabled=true,model='fixture',bound=100000; insert into auth.users values(gen_random_uuid()),(gen_random_uuid()); insert into plate_private.scan_access(user_id) select id from auth.users",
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
        "../migrations/20261227074925_active_identity.sql",
        import.meta.url,
      ),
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
  await admin.query("delete from auth.sessions where user_id=$1", [one]);
  assert.deepEqual(await both(), [null, two]);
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
        "select public.reserve_scan($1,$2,'fixture',100000) as result",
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
  await admin.query("update plate_private.scan_months set committed=4900000");
  assert.deepEqual((await Promise.all([claim(a, two), claim(b, two)])).sort(), [
    "budget",
    "reserved",
  ]);
  console.log("Passed simultaneous duplicate, daily and monthly reservations");
} finally {
  await Promise.all(clients.map((c) => c.end()));
}
