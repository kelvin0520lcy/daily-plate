import { spawnSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import { summarize, reviewedDrafts } from "./errors.mjs";

test("measured errors include failures in coverage and exclude partial values", () => {
  const ref = { grams: 50, energy: 80, protein: 5 };
  const report = summarize([
    { ref, values: { grams: 70, energy: 60, protein: null } },
    { ref, values: { grams: 40, protein: 0 } },
    { ref, values: null },
  ]);
  assert.equal(report.usable, 2);
  assert.equal(report.attempts, 3);
  assert.deepEqual(report.grams, { n: 2, mae: 15, bias: 5, worst: 20 });
  assert.deepEqual(report.energy, { n: 1, mae: 20, bias: -20, worst: 20 });
  assert.equal(report.protein.mae, 5);
  assert.equal(summarize([]).grams.mae, null);
});

test("CLI replays plate, label and failed attempt without a network request", () => {
  const label = {
    mode: "label",
    version: 1,
    name: "Test",
    basis: 40,
    energyKcal: 160,
    proteinG: 5,
    unit: "g",
    sodiumMg: 0,
    fatG: 3,
    carbsG: 27,
    sugarG: 0,
    saturatedFatG: null,
    fibreG: null,
  };
  const plate = {
    version: 1,
    mode: "plate",
    dish: "Rice",
    portion: "1 cup cooked rice",
    items: [
      {
        name: "white rice",
        grams: 180,
        preparation: "cooked",
        alternative: null,
        kcalPer100: 130,
        proteinPer100: 2.5,
        confidence: "high",
      },
    ],
  };
  const run = spawnSync(
    process.execPath,
    ["--import", "tsx", "eval/weighed.mjs", "-"],
    {
      encoding: "utf8",
      input: JSON.stringify([
        { id: "a", ref: { grams: 60, protein: 7.5 }, result: label },
        {
          id: "b",
          ref: { grams: 170 },
          identification: "match",
          result: plate,
        },
        { id: "c", ref: { grams: 40 }, result: null },
      ]),
    },
  );
  assert.equal(run.status, 0, run.stderr);
  const { metrics, comparisons } = JSON.parse(run.stdout);
  assert.equal(metrics.raw.attempts, 3);
  assert.equal(metrics.draft.usable, 2);
  assert.equal(metrics.identification.matchWithin20Percent, 1);
  assert.equal(metrics.identification.failed, 1);
  assert.equal(metrics.identification.unreviewed, 1);
  assert.equal(comparisons[1].raw.grams, 180);
  assert.equal(comparisons[1].draft.grams, 158);
  assert.equal(metrics.weighed.protein.mae, 0);
  assert.equal(metrics.draft.protein.n, 1);
});

test("correct mass never compensates for mistaken identity or a failed scan", () => {
  const row = (identification, grams) => ({
    identification,
    ref: { grams: 100 },
    draft: grams ? { grams } : null,
  });
  assert.deepEqual(
    reviewedDrafts([
      row("miss", 100),
      row("partial", 101),
      row("match", 120),
      row("match", 79),
      row(undefined, 105),
      row("match", null),
    ]),
    {
      attempts: 6,
      match: 2,
      partial: 1,
      miss: 1,
      unreviewed: 1,
      failed: 1,
      within20Percent: 4,
      matchWithin20Percent: 1,
    },
  );
  assert.throws(() => reviewedDrafts([row("possible", 100)]), /grade/);
});
