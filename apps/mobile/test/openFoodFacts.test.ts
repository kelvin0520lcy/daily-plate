import test from "node:test";
import assert from "node:assert/strict";
import { openFoodFacts, readProduct } from "../src/platform/openFoodFacts";

const code = "9556001000000";
const reply = (product: object) => ({
  status: 1,
  product: {
    code,
    product_name: " Milk  chocolate ",
    brands: "Sample, Other",
    serving_quantity: "25",
    serving_quantity_unit: "g",
    product_quantity_unit: "g",
    nutriments: {
      "energy-kcal_100g": 530,
      proteins_100g: 7.4999999999,
      carbohydrates_100g: 58,
      fat_100g: 30,
      "saturated-fat_100g": 18,
      sugars_100g: 56,
      sodium_100g: 0.08,
    },
    ...product,
  },
});

test("a product becomes an editable label with sodium in mg and unknowns left out", () => {
  assert.deepEqual(readProduct(code, reply({})), {
    barcode: code,
    name: "Sample Milk chocolate",
    basis: 100,
    amount: 25,
    values: {
      protein: 7.5,
      carbs: 58,
      fat: 30,
      sugar: 56,
      saturatedFat: 18,
      energy: 530,
      sodium: 80,
    },
  });
  const kj = readProduct(
    code,
    reply({ serving_quantity: null, nutriments: { "energy-kj_100g": 2218 } }),
  );
  assert.deepEqual(kj?.values, { energy: 530 });
  assert.equal(kj?.amount, 0);
});

test("a drink keeps mL, and a portion in another or unknown unit is left blank", () => {
  const read = (serving?: string, pack?: string) => {
    const food = readProduct(
      code,
      reply({
        serving_quantity: 330,
        serving_quantity_unit: serving,
        product_quantity_unit: pack,
      }),
    )!;
    return [food.amount, food.volume];
  };
  assert.deepEqual(read("ml", "ml"), [330, true]);
  assert.deepEqual(read(undefined, "ml"), [330, true]);
  assert.deepEqual(read("ml", undefined), [330, true]);
  assert.deepEqual(read("g", "g"), [330, undefined]);
  assert.deepEqual(read("g", "ml"), [0, true]);
  assert.deepEqual(read("ml", "g"), [0, undefined]);
  assert.deepEqual(read(), [0, undefined]);
});

test("missing, mismatched or impossible records count as no label", () => {
  for (const product of [
    { nutriments: {} },
    { nutriments: { "energy-kcal_100g": 2218 } },
    { nutriments: { "energy-kcal_100g": -1 } },
    { product_name: "" },
    { code: "9556001000017" },
  ])
    assert.equal(readProduct(code, reply(product)), undefined);
  for (const body of [null, {}, { status: 0 }])
    assert.equal(readProduct(code, body), undefined);
});

test("only the barcode is sent, a miss is not an error and an outage is", async () => {
  const calls: Parameters<typeof fetch>[] = [];
  const answer = (response: () => Response) =>
    openFoodFacts(async (...args) => {
      calls.push(args);
      return response();
    });
  const { signal } = new AbortController();
  const food = await answer(() => Response.json(reply({})))(code, signal);
  assert.equal(food?.name, "Sample Milk chocolate");
  const [url, options] = calls[0]!;
  assert.match(
    String(url),
    /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/9556001000000\?fields=[a-z_,]+$/,
  );
  assert.deepEqual(options?.headers, { "User-Agent": "NutritionDiary/1.0" });
  assert.equal(options?.body, undefined);
  assert.equal(options?.credentials, "omit");
  assert.equal(
    await answer(() => new Response("", { status: 404 }))(code, signal),
    undefined,
  );
  await assert.rejects(
    answer(() => new Response("", { status: 503 }))(code, signal),
  );
  const sent = calls.length;
  assert.equal(await answer(() => Response.json({}))("123", signal), undefined);
  assert.equal(calls.length, sent);
});

test("a slow lookup gives up", async () => {
  const lookUp = openFoodFacts(
    (_, options) =>
      new Promise((_resolve, reject) =>
        options!.signal!.addEventListener("abort", () =>
          reject(Error("Aborted")),
        ),
      ),
    5,
  );
  await assert.rejects(lookUp(code, new AbortController().signal));
});
