// Local development replay only. No account, model calls or images required.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { summarize, reviewedDrafts } from "./errors.mjs";
const require = createRequire(import.meta.url);
const { scale, totals } = require("@diary/core");
const { parseResult } = require("@diary/contracts");
const {
  photoPortion,
} = require("../apps/mobile/src/features/capture/estimation/photoPortion.ts");
const {
  distribute,
} = require("../apps/mobile/src/features/capture/estimation/measurement.ts");
const { suggestions } = require("../apps/mobile/src/features/capture/model.ts");

function value(foods) {
  if (!foods?.length || foods.some((f) => !Object.keys(f.values).length))
    return null;
  const nutrients = totals(foods.map(scale));
  return {
    grams: foods.reduce((s, f) => s + f.amount, 0),
    ...Object.fromEntries(
      Object.entries(nutrients).map(([k, v]) => [
        k,
        v.known === foods.length ? v.value : null,
      ]),
    ),
  };
}
function compare({ id, ref, result }) {
  const empty = { id, ref, raw: null, draft: null, weighed: null };
  if (!result) return empty;
  let parsed;
  try {
    parsed = parseResult(result.mode, result);
  } catch {
    return empty;
  }
  const { raw, foods } =
    parsed.mode === "plate"
      ? photoPortion(parsed, [])
      : {
          raw: suggestions(parsed, []).map((r) => r.food),
          foods: suggestions(parsed, []).map((r) => r.food),
        };
  const weights = distribute(
    foods.map((f) => f.amount),
    String(ref.grams),
  );
  return {
    id,
    ref,
    raw: value(raw),
    draft: value(foods),
    weighed: weights
      ? value(foods.map((f, i) => ({ ...f, amount: weights[i] })))
      : null,
  };
}
const input = JSON.parse(
  readFileSync(process.argv[2] === "-" ? 0 : process.argv[2], "utf8"),
);
const ids = new Set();
if (!Array.isArray(input) || !input.length)
  throw Error("Provide measured cases");
for (const row of input) {
  if (
    !row.id ||
    ids.has(row.id) ||
    !Number.isFinite(row.ref?.grams) ||
    row.ref.grams <= 0
  )
    throw Error("Invalid or duplicate measured case");
  ids.add(row.id);
}
const comparisons = input.map(compare);
const metrics = Object.fromEntries(
  ["raw", "draft", "weighed"].map((stage) => [
    stage,
    summarize(comparisons.map((row) => ({ ref: row.ref, values: row[stage] }))),
  ]),
);
if (input.some((row) => row.identification !== undefined)) {
  metrics.identification = reviewedDrafts(
    comparisons.map(({ draft, ref }, i) => ({
      draft,
      ref,
      identification: input[i].identification,
    })),
  );
}
console.log(JSON.stringify({ comparisons, metrics }, null, 2));
