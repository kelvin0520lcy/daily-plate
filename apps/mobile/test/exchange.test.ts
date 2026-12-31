import assert from "node:assert/strict";
import test from "node:test";
import { Oversize, Stale } from "../src/platform/sync/engine";
import { exchangeFor, wireCodec } from "../src/platform/sync/exchange";
test("only encrypted bytes and expected revision go to the authenticated RPC", async () => {
  const bytes = crypto.getRandomValues(new Uint8Array(52429));
  const codec = wireCodec({
    seal: async () => bytes,
    open: async (data) => {
      assert.deepEqual(data, bytes);
      return "diary";
    },
  });
  const payload = await codec.seal("diary", "private");
  assert.equal(await codec.open(payload, "private"), "diary");
  const { exchange } = exchangeFor(
    "public",
    async () => "access",
    () => {},
    async (url, req) => {
      assert.match(String(url), /\/rpc\/plate_sync$/);
      assert.equal(req?.redirect, "error");
      assert.equal(
        new Headers(req?.headers).get("Authorization"),
        "Bearer access",
      );
      assert.deepEqual(JSON.parse(String(req?.body)), {
        action: "write",
        expected: 3,
        body: payload,
      });
      return Response.json({
        status: "ok",
        revision: 4,
        epoch: 0,
        payload: null,
      });
    },
  );
  assert.equal(
    (await exchange("write", 3, payload, new AbortController().signal))
      .revision,
    4,
  );
});
test("invalid responses never substitute an empty cloud diary", async () => {
  for (const value of [
    { status: "stale" },
    { status: "ok", revision: 1, epoch: 0, payload: 42 },
    {},
  ]) {
    const { exchange } = exchangeFor(
      "key",
      async () => "access",
      () => {},
      async () => Response.json(value),
    );
    await assert.rejects(
      exchange("read", 1, null, new AbortController().signal),
    );
  }
});
test("photo bundles use their own calls, and stale or full replies stop the sync", async () => {
  const calls: { url: string; body: unknown }[] = [];
  let reply: unknown;
  const { parts } = exchangeFor(
    "public",
    async () => "access",
    () => {},
    async (url, req) => {
      calls.push({ url: String(url), body: JSON.parse(String(req?.body)) });
      return Response.json(reply);
    },
  );
  const { signal } = new AbortController();
  const id = crypto.randomUUID();
  reply = { status: "ok", parts: [id] };
  assert.deepEqual(await parts.list(signal), [id]);
  reply = { status: "ok" };
  await parts.write(id, 2, "sealed", signal);
  reply = { status: "ok", revision: 3, epoch: 0, payload: null };
  await parts.commit(2, "records", [id], signal);
  assert.match(calls[1]!.url, /\/rpc\/plate_part$/);
  assert.deepEqual(calls[1]!.body, {
    action: "write",
    expected: 2,
    part: id,
    body: "sealed",
  });
  assert.match(calls[2]!.url, /\/rpc\/plate_commit$/);
  assert.deepEqual(calls[2]!.body, {
    expected: 2,
    body: "records",
    parts: [id],
  });
  reply = { status: "stale" };
  await assert.rejects(parts.read(id, signal), Stale);
  reply = { status: "full" };
  await assert.rejects(parts.write(id, 2, "sealed", signal), Oversize);
});
