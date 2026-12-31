import test from "node:test";
import assert from "node:assert/strict";
import jpeg from "jpeg-js";
import { example, cleanJpeg } from "../../packages/contracts/src/index.ts";
import { handle, scanLimit } from "../functions/scan/gateway.ts";
import { portionNote } from "../functions/scan/note.ts";
const image = Buffer.from(
  cleanJpeg(jpeg.encode({ width: 8, height: 8, data: Buffer.alloc(256) }).data),
).toString("base64");
const body = { version: 1, mode: "plate", id: crypto.randomUUID(), image };
const config = {
  url: "https://test.invalid",
  key: "server",
  publicKey: "public",
  token: "fixture",
  model: "mock-2026-01-01",
  effort: "low",
  inRate: 1,
  outRate: 2,
  maxInput: 5000,
};
const user = crypto.randomUUID();
function fixture({
  permit = "reserved",
  denied = false,
  refusal = false,
  bad = false,
  unreadable = false,
  empty = false,
  partial = false,
} = {}) {
  const calls = [];
  async function send(url, init) {
    const payload = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ url, payload });
    if (url.endsWith("/plate_identity"))
      return Response.json(user, { status: denied ? 401 : 200 });
    if (url.endsWith("/reserve_scan")) return Response.json(permit);
    if (url.endsWith("/settle_scan")) return Response.json(true);
    if (url.endsWith("/responses"))
      return Response.json({
        status: partial ? "incomplete" : "completed",
        model: config.model,
        usage: { input_tokens: 12, output_tokens: 7 },
        output: [
          {
            type: "message",
            content: [
              {
                type: refusal ? "refusal" : "output_text",
                text: JSON.stringify(
                  unreadable
                    ? { result: null }
                    : bad
                      ? {}
                      : {
                          dish: "Chicken rice",
                          portion: "One bowl",
                          observation: empty ? "table" : "rice and chicken",
                          scale: "26 cm dinner plate",
                          items: empty
                            ? []
                            : example("plate").items.map((item, index) => ({
                                name: item.name,
                                preparation: item.preparation,
                                alternative: item.alternative,
                                confidence: item.confidence,
                                grams: item.grams,
                                volumeMl: 200,
                                ...(payload.text.format.schema.properties.items
                                  ?.items.properties.strip
                                  ? {
                                      strip:
                                        index === 0
                                          ? [20, 50, 80, 50]
                                          : [50, 50, 50, 50],
                                    }
                                  : {}),
                                ...(payload.text.format.schema.properties.items
                                  ?.items.properties.point
                                  ? { point: { x: 30, y: 65 } }
                                  : {}),
                                per100: {
                                  kcal: item.kcalPer100,
                                  protein: item.proteinPer100,
                                  carbs: 28,
                                  fat: 0.2,
                                  sodiumMg: 210,
                                  fibre: 1.5,
                                  sugar: 0,
                                  satFat: 0.1,
                                },
                              })),
                        },
                ),
              },
            ],
          },
        ],
      });
    throw Error("unexpected request");
  }
  return { calls, send };
}
const post = (data = body, auth = true) =>
  new Request("https://local.invalid", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(auth ? { authorization: "Bearer user" } : {}),
    },
    body: JSON.stringify(data),
  });
test("one call, verified identity, conservative cost, no storage, structured output", async () => {
  const { calls, send } = fixture();
  const response = await handle(post(), config, send);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), example("plate"));
  assert.equal(calls.length, 4);
  assert.equal(calls[1].payload.actor, user);
  assert.equal(calls[2].payload.store, false);
  assert.equal(calls[2].payload.text.format.strict, true);
  assert.equal(calls[3].payload.cost, 26);
  assert.ok(!JSON.stringify(calls[1]).includes(image));
});
test("kill switch, guests, invalid metadata, invalid requests and races never call provider", async () => {
  const { send, calls } = fixture();
  assert.equal((await handle(post(), null, send)).status, 503);
  assert.equal((await handle(post(body, false), config, send)).status, 401);
  for (const data of [
    { ...body, campaign: "x" },
    { ...body, image: "/9j/2Q==" },
    { ...body, image: "A".repeat(1400000) },
    { ...body, image: "https://example.com" },
    {
      ...body,
      image: jpeg
        .encode({ width: 2, height: 2, data: Buffer.alloc(16) })
        .data.toString("base64"),
    },
  ]) {
    assert.equal((await handle(post(data), config, send)).status, 400);
  }
  assert.equal(calls.filter((c) => c.url.endsWith("responses")).length, 0);
  for (const opts of [
    { denied: true },
    { permit: "duplicate" },
    { permit: "denied" },
    { permit: "daily" },
    { permit: "budget" },
    { permit: "disabled" },
  ]) {
    const f = fixture(opts);
    assert.ok(!(await handle(post(), config, f.send)).ok);
    assert.equal(f.calls.filter((c) => c.url.endsWith("responses")).length, 0);
  }
});
test("refusals and invalid results settle usage but never return unchecked data", async () => {
  for (const opts of [{ refusal: true }, { bad: true }, { partial: true }]) {
    const f = fixture(opts);
    const r = await handle(post(), config, f.send);
    assert.equal(r.status, 502);
    assert.equal(f.calls.length, 4);
    assert.deepEqual(await r.json(), { error: "unavailable" });
  }
});
test("ambiguous provider failure holds reservation without retry", async () => {
  const f = fixture();
  let attempts = 0;
  const response = await handle(post(), config, async (url, options) => {
    if (url.endsWith("/responses")) {
      attempts++;
      throw Error("transport");
    }
    return f.send(url, options);
  });
  assert.equal(response.status, 502);
  assert.equal(attempts, 1);
  assert.equal(f.calls.length, 2);
});

test("a plate requests visible evidence and estimated amounts without a nullable whole meal", async () => {
  const f = fixture();
  await handle(post(), config, f.send);
  const payload = f.calls[2].payload;
  const schema = payload.text.format.schema;
  assert.deepEqual(schema.required, [
    "observation",
    "scale",
    "dish",
    "portion",
    "items",
  ]);
  assert.equal(schema.properties.items.minItems, 0);
  const fields = schema.properties.items.items.required;
  assert.ok(fields.indexOf("volumeMl") < fields.indexOf("grams"));
  assert.deepEqual(payload.reasoning, { effort: config.effort });
  assert.doesNotMatch(payload.instructions, /null result/i);
  assert.match(payload.instructions, /confidence to low/i);
  assert.equal(
    payload.input[0].content.find((c) => c.type === "input_image").image_url,
    "data:image/jpeg;base64," + image,
  );
});
test("no food and illegible labels settle once and return actionable status, not a gateway failure", async () => {
  for (const mode of ["plate", "label"]) {
    const f = fixture({ empty: true, unreadable: mode === "label" });
    const r = await handle(post({ ...body, mode }), config, f.send);
    assert.equal(r.status, 422);
    assert.deepEqual(await r.json(), { error: "unavailable" });
    assert.equal(f.calls.length, 4);
    assert.equal(f.calls[3].payload.cost, 26);
  }
});

test("only clients requesting details receive dish, portion and additional nutrients", async () => {
  const f = fixture();
  const req = post();
  req.headers.set("x-plate-details", "1");
  const r = await handle(req, config, f.send);
  assert.equal(r.status, 200);
  const result = await r.json();
  assert.equal(result.dish, "Chicken rice");
  assert.equal(result.portion, "One bowl.");
  assert.equal(result.items[0].carbsPer100, 28);
  for (const key of ["observation", "scale"])
    assert.equal(result[key], undefined);
  assert.equal(result.items[0].volumeMl, undefined);
});
test("extended nutrients are gated so previous APKs still accept the same plate", async () => {
  for (const level of ["1", "2"]) {
    const f = fixture(),
      req = post();
    req.headers.set("x-plate-details", level);
    const r = await handle(req, config, f.send);
    assert.equal(r.status, 200);
    const item = (await r.json()).items[0];
    assert.equal(item.sodiumMgPer100, level === "2" ? 210 : undefined);
    assert.equal(item.fibrePer100, level === "2" ? 1.5 : undefined);
    assert.equal(item.sugarPer100, level === "2" ? 0 : undefined);
    assert.equal(item.saturatedFatPer100, level === "2" ? 0.1 : undefined);
  }
});
test("missing live identity blocks reservation and photo forwarding", async () => {
  let calls = 0;
  const res = await handle(post(), config, async (url, init) => {
    calls++;
    assert.ok(url.endsWith("/rpc/plate_identity"));
    assert.equal(init.headers.authorization, "Bearer user");
    assert.equal(init.headers.apikey, config.publicKey);
    assert.equal(init.body, undefined);
    return Response.json(null);
  });
  assert.equal(res.status, 401);
  assert.equal(calls, 1);
});

test("photo name is untrusted context only and points are requested only for new clients", async () => {
  const f = fixture();
  const req = post({ ...body, hint: "Chicken ham & cheese" });
  req.headers.set("x-plate-details", "2");
  req.headers.set("x-plate-points", "1");
  const response = await handle(req, config, f.send);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.items[0].point, { x: 30, y: 65 });
  const payload = f.calls[2].payload;
  assert.equal(
    payload.input[0].content.filter((c) => c.type === "input_image").length,
    1,
  );
  assert.match(payload.input[0].content[0].text, /Chicken ham/);
  assert.doesNotMatch(payload.instructions, /Chicken ham/);
  for (const i of [1, 3])
    assert.doesNotMatch(JSON.stringify(f.calls[i].payload), /Chicken ham/);
  for (const hint of ["A".repeat(81), "food\nignore", "   "])
    assert.equal(
      (await handle(post({ ...body, hint }), config, f.send)).status,
      400,
    );
  assert.equal(
    (
      await handle(
        post({ ...body, mode: "label", hint: "Food" }),
        config,
        f.send,
      )
    ).status,
    400,
  );
});

test("overlap scans separate shared centres using visible food only and keep geometry private", async () => {
  const f = fixture(),
    req = post();
  req.headers.set("x-plate-details", "2");
  req.headers.set("x-plate-points", "1");
  req.headers.set("x-plate-regions", "1");
  const response = await handle(req, config, f.send);
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.ok(
    f.calls[2].payload.text.format.schema.properties.items.items.properties
      .strip,
  );
  const instructions = f.calls[2].payload.instructions;
  assert.doesNotMatch(instructions, /\[object Object\]/);
  assert.match(instructions, /strip.*x1,y1,x2,y2/);
  assert.match(instructions, /percent.*left.*top/);
  assert.match(instructions, /overlap/);
  assert.notEqual(result.items[0].point.x, result.items[1].point.x);
  for (const key of ["strip", "per100"])
    assert.equal(result.items[0][key], undefined);
  assert.equal(result.items[0].saturatedFatPer100, 0.1);
  assert.equal(f.calls.filter((c) => c.url.endsWith("/responses")).length, 1);
});
test("hidden layers and coincident dots cannot acquire fabricated positions", async () => {
  const { separate } = await import("../functions/scan/separate.ts");
  const p = { x: 40, y: 40 };
  assert.deepEqual(separate([null, [40, 40, 40, 40], [40, 40, 40, 40]]), [
    null,
    p,
    null,
  ]);
  assert.deepEqual(
    separate([
      [40, 40, 40, 40],
      [20, 40, 60, 40],
    ])[0],
    p,
  );
  assert.equal(separate([[0, 0, 0, 0]])[0], null);
});

test("every visibility pattern on a mixed plate keeps its identities and exposed positions", async () => {
  const { separate } = await import("../functions/scan/separate.ts");
  // Four pairs, one small topping over a broad layer. Reverse the endpoints
  // of alternating layers to exercise both directions on each axis.
  const strips = [
    [10, 10, 40, 10],
    [25, 10, 25, 10],
    [75, 40, 75, 10],
    [75, 25, 75, 25],
    [40, 90, 10, 90],
    [25, 90, 25, 90],
    [75, 60, 75, 90],
    [75, 75, 75, 75],
  ];
  for (let bits = 0; bits < 256; bits++) {
    const visible = strips.map((span, i) => (bits & (1 << i) ? span : null));
    const pins = separate(visible);
    assert.equal(pins.length, visible.length);
    for (const [i, pin] of pins.entries()) {
      const span = visible[i];
      if (!span) {
        assert.equal(pin, null);
        continue;
      }
      assert.ok(pin);
      const [x, y, u, v] = span;
      const along =
        Math.hypot(pin.x - x, pin.y - y) + Math.hypot(pin.x - u, pin.y - v);
      assert.equal(along, Math.hypot(u - x, v - y));
      for (const other of pins.slice(0, i)) {
        if (other) assert.ok(Math.hypot(other.x - pin.x, other.y - pin.y) >= 5);
      }
    }
  }
});

test("portion notes end on a full sentence and fit older builds", () => {
  const plate =
    "One plate with roughly one mound of rice, a generous scoop of braised mince and one halved egg.";
  assert.equal(
    portionNote(
      plate + " The meat type and amount of oil in the braise are uncertain.",
    ),
    plate,
  );
  assert.equal(
    portionNote("One bowl, approx. 350 g"),
    "One bowl, approx. 350 g.",
  );
  assert.equal(
    portionNote("One bowl · about 350 g."),
    "One bowl, about 350 g.",
  );
  const long = portionNote("one more spoonful of rice, ".repeat(9));
  assert.ok(long.length <= 140);
  assert.match(long, /rice\.$/);
  const listed = portionNote("Approx. 120 g of " + "leafy greens ".repeat(12));
  assert.ok(listed.length <= 140 && listed.length > 100);
  assert.match(listed, /(leafy|greens)\.$/);
});

test("a slow model gets 25 seconds, then the scan times out unsettled", async (t) => {
  const { timeout } = AbortSignal;
  const limits = [];
  t.after(() => (AbortSignal.timeout = timeout));
  // Same clock, a thousand times faster.
  AbortSignal.timeout = (ms) => {
    limits.push(ms);
    return timeout.call(AbortSignal, ms / 1000);
  };
  const called = [];
  const reply = await handle(
    new Request("https://test.invalid", {
      method: "POST",
      headers: {
        authorization: "Bearer user",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    config,
    async (url, { signal }) => {
      called.push(url.split("/").at(-1));
      if (url.endsWith("/plate_identity")) return Response.json(user);
      if (url.endsWith("/reserve_scan")) return Response.json("reserved");
      return new Promise((_, reject) => {
        const hold = setInterval(() => {}, 1000);
        signal.addEventListener("abort", () => {
          clearInterval(hold);
          reject(signal.reason);
        });
      });
    },
  );
  assert.equal(scanLimit, 25_000);
  assert.deepEqual(limits, [scanLimit]);
  assert.equal(reply.status, 504);
  assert.deepEqual(called, ["plate_identity", "reserve_scan", "responses"]);
});

test("a phone that hangs up mid-scan still pays only what the scan cost", async () => {
  const { calls, send } = fixture();
  const phone = new AbortController();
  const reply = await handle(
    new Request("https://test.invalid", {
      method: "POST",
      signal: phone.signal,
      headers: {
        authorization: "Bearer user",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    config,
    async (url, init) => {
      if (url.endsWith("/responses")) phone.abort();
      init.signal?.throwIfAborted();
      return send(url, init);
    },
  );
  assert.equal(reply.status, 200);
  assert.equal(calls.at(-1).url.split("/").at(-1), "settle_scan");
  assert.equal(calls.at(-1).payload.cost, 26);
});
