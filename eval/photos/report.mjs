// Compare every saved run.
//
//   node eval/photos/report.mjs --split held
//   node eval/photos/report.mjs --list gpt-6.1-terra+low
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { identify, quantile, score, values } from "./grade.mjs";

const { values: args } = parseArgs({
  options: {
    split: { type: "string", default: "dev" },
    list: { type: "string" },
  },
});
const here = new URL(".", import.meta.url);
const runs = new URL("../data/runs/", here);
const read = (url) => JSON.parse(readFileSync(url, "utf8"));
const load = (set) =>
  read(new URL(set + ".json", here)).filter((c) => c.split === args.split);
const sets = Object.fromEntries(
  ["atlas", "nutrition5k", "malaysian"].map((set) => [set, load(set)]),
);
function answersOf(run) {
  const folder = new URL(run + "/", runs);
  const rows = readdirSync(folder).map((file) => read(new URL(file, folder)));
  return new Map(rows.map((row) => [row.id, row]));
}
const round = (n) => Math.round(n * 10) / 10;

function list(run) {
  const answers = answersOf(run);
  for (const ref of Object.values(sets).flat()) {
    const result = answers.get(ref.id)?.result;
    const got = result ? values(result) : null;
    const columns = [
      ref.id,
      ref.match && result ? identify(result, ref) : "",
      ref.dish ?? ref.contents.join(", "),
      result?.dish ?? "no answer",
      "g " + (ref.grams ?? "?") + " > " + (got ? round(got.grams) : "-"),
    ];
    if (ref.energy)
      columns.push(
        "kcal " + ref.energy + " > " + (got?.energy ? round(got.energy) : "-"),
      );
    console.log(columns.join(" | "));
  }
}

function compare(run) {
  const answers = answersOf(run);
  for (const [set, cases] of Object.entries(sets)) {
    const rows = cases.flatMap((c) => answers.get(c.id) ?? []);
    if (!rows.length) continue;
    const { photos, answered, identity, ...errors } = score(cases, answers);
    console.log("\n" + run + " / " + set, answered + "/" + photos, "answered");
    if (identity) console.log("  dish", identity);
    for (const [key, e] of Object.entries(errors))
      console.log(
        `  ${key}: mean error ${round(e.mae)}, bias ${round(e.bias)},`,
        `median ${round(e.medianPercent)}%, within 20% ${e.within20}/${e.n}`,
      );
    const cost = rows.reduce((sum, r) => sum + r.cost, 0) / rows.length / 1e6;
    const times = rows.map((r) => r.ms);
    console.log(
      `  $${cost.toFixed(4)} per scan,`,
      `${quantile(times, 0.5)} ms median, ${quantile(times, 0.95)} ms p95`,
    );
  }
}

if (args.list) list(args.list);
else if (existsSync(runs)) readdirSync(runs).sort().forEach(compare);
