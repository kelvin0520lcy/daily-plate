import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

test("identity requires a live session for the same confirmed account", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const a = randomUUID(),
    b = randomUUID(),
    session = randomUUID(),
    other = randomUUID();
  await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema plate_private; create schema auth;
 create table auth.users(id uuid primary key, is_anonymous boolean default false, email_confirmed_at timestamptz default now(), deleted_at timestamptz, banned_until timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);
 create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims')::jsonb$$;
 create function auth.uid() returns uuid language sql as $$select (auth.jwt()->>'sub')::uuid$$;
 insert into auth.users(id) values('${a}'),('${b}');
 insert into auth.sessions values('${session}','${a}',null),('${other}','${b}',null);`);
  await db.exec(
    await readFile(
      new URL(
        "../migrations/20261227083714_active_identity.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const identify = async (sub = a, session_id = session) => {
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub, session_id, user_metadata: { id: b } }),
    ]);
    return (await db.query("select public.plate_identity() as id")).rows[0].id;
  };
  await db.exec("set role anon");
  await assert.rejects(identify(), { code: "42501" });
  await db.exec("reset role; set role authenticated");
  await assert.rejects(db.exec("select * from auth.sessions"), {
    code: "42501",
  });
  assert.equal(await identify(), a);
  assert.equal(await identify(b, other), b);
  assert.equal(await identify(a, other), null);
  assert.equal(await identify(a, null), null);
  for (const change of [
    "is_anonymous=true",
    "email_confirmed_at=null",
    "deleted_at=now()",
    "banned_until=now()+interval '1 day'",
  ]) {
    await db.exec(
      "begin; reset role; update auth.users set " +
        change +
        "; set role authenticated",
    );
    assert.equal(await identify(), null);
    await db.exec("rollback");
  }
  await db.exec(
    "reset role; update auth.sessions set not_after=now() where user_id='" +
      a +
      "'; set role authenticated",
  );
  assert.equal(await identify(), null);
  await db.exec(
    "reset role; delete from auth.sessions; set role authenticated",
  );
  assert.equal(await identify(b, other), null);
});
