// Send the benchmark photos through the production prompt and parser.
// Spends real money. Answers are cached, so a repeat run only pays for gaps.
//
//   node eval/photos/run.mjs --model gpt-6.1-terra --effort low --limit 1.00
//   node eval/photos/run.mjs --set foodseg ... for ingredient positions
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

// US dollars per million tokens, https://developers.openai.com/api/docs/pricing
const rates = [
  [/^gpt-5\.4-mini/, 0.75, 4.5],
  [/^gpt-6-luna/, 0.1, 0.5],
  [/^gpt-6\.1-terra/, 1, 5],
  [/^gpt-6\.2-sol/, 2, 10],
];
const { values: args } = parseArgs({
  options: {
    model: { type: "string", default: "" },
    effort: { type: "string", default: "none" },
    tag: { type: "string", default: "" },
    split: { type: "string", default: "dev" },
    set: { type: "string", default: "atlas,nutrition5k,malaysian" },
    limit: { type: "string", default: "0.50" },
    workers: { type: "string", default: "4" },
    // Point at another checkout to compare prompts on the same photos.
    provider: {
      type: "string",
      default: "supabase/functions/scan/provider.ts",
    },
  },
});
const rate = rates.find(([pattern]) => pattern.test(args.model));
if (!rate) throw Error("Unknown model " + args.model);
const { analyse, charge } = await import(
  pathToFileURL(resolve(args.provider)).href
);
const here = new URL(".", import.meta.url);
const data = new URL("../data/", here);
const name = [args.model, args.effort, args.tag].filter(Boolean).join("+");
const out = new URL("runs/" + name + "/", data);
mkdirSync(out, { recursive: true });

const queue = args.set
  .split(",")
  .flatMap((set) => JSON.parse(readFileSync(new URL(set + ".json", here))))
  .filter((c) => c.split === args.split)
  .filter((c) => !existsSync(new URL(c.id + ".json", out)));
const provider = {
  // A network secret is added by the proxy, which ignores this placeholder.
  token: process.env.OPENAI_API_KEY || "set-by-proxy",
  model: args.model,
  effort: args.effort,
  inRate: rate[1],
  outRate: rate[2],
  maxInput: 8192,
};
const count = { scanned: 0, failed: 0, spent: 0 };

async function scan({ id }) {
  const image = readFileSync(new URL("photos/" + id + ".jpg", data));
  const started = Date.now();
  let reason;
  const send = async (url, init) => {
    const reply = await fetch(url, init);
    if (!reply.ok)
      reason = reply.status + " " + (await reply.clone().text()).slice(0, 300);
    return reply;
  };
  try {
    const receipt = await analyse(
      provider,
      "plate",
      image.toString("base64"),
      send,
      AbortSignal.timeout(60000),
      true,
      undefined,
      true,
    );
    const { input, output, cost } = receipt;
    count.spent += cost / 1e6;
    let result = null;
    try {
      result = receipt.read();
    } catch (error) {
      reason = error.message;
    }
    const ms = Date.now() - started;
    const row = { id, result, reason, input, output, cost, ms };
    writeFileSync(new URL(id + ".json", out), JSON.stringify(row, null, 1));
    count.scanned++;
  } catch (error) {
    // Not saved. A service error says nothing about accuracy, so retry later.
    count.failed++;
    console.error(id, reason ?? error.message);
  }
}

// Leave room for every scan in flight, so the limit holds.
const workers = Number(args.workers);
const reserve = (workers * charge(provider, provider.maxInput, 4000)) / 1e6;
async function work() {
  while (
    queue.length &&
    count.failed < 5 &&
    count.spent + reserve < Number(args.limit)
  )
    await scan(queue.shift());
}
await Promise.all(Array.from({ length: workers }, work));
console.log(name, { ...count, left: queue.length });
