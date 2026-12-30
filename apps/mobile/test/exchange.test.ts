import assert from "node:assert/strict";
import test from "node:test";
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
  const exchange = exchangeFor(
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
    const exchange = exchangeFor(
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
