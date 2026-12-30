// Local-only transport exercise. No Supabase credentials, database or diary.
import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { exchangeFor } = createRequire(import.meta.url)(
  "../apps/mobile/src/platform/sync/exchange.ts",
);
const payload = "A".repeat(2 ** 21);
let received = 0,
  attempt = 0,
  committed = null;
const server = createServer((req, res) => {
  const current = ++attempt;
  const chunks = [];
  req.on("data", (part) => {
    chunks.push(part);
    if (current === 1) {
      received += part.length;
      req.destroy();
    }
  });
  req.on("end", () => {
    if (current === 1) return;
    const { action, body } = JSON.parse(Buffer.concat(chunks).toString());
    if (action === "write") committed = body;
    const reply = JSON.stringify({
      status: "ok",
      epoch: 0,
      revision: 1,
      payload: action === "read" ? committed : null,
    });
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(reply),
    });
    if (current === 3) {
      res.write(reply.slice(0, 4096));
      setTimeout(() => res.destroy(), 15);
      return;
    }
    let offset = 0;
    const tick = setInterval(() => {
      res.write(reply.slice(offset, offset + 65536));
      offset += 65536;
      if (offset >= reply.length) {
        clearInterval(tick);
        res.end();
      }
    }, 4);
    res.on("close", () => clearInterval(tick));
  });
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const rpc = exchangeFor(
    "synthetic",
    async () => "synthetic",
    () => {},
    (_, options) => fetch("http://127.0.0.1:" + server.address().port, options),
  );
  const write = () => rpc("write", 0, payload, AbortSignal.timeout(5000));
  const read = () => rpc("read", 0, null, AbortSignal.timeout(5000));
  await assert.rejects(write());
  assert(received > 0 && received < payload.length);
  assert.equal(committed, null);
  assert.equal((await write()).revision, 1);
  await assert.rejects(read());
  assert.equal((await read()).payload === payload, true);
  console.log(
    "2 MiB interrupted upload, truncated download and delayed retry passed",
  );
} finally {
  server.close();
  server.closeAllConnections();
}
