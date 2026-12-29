import { test } from "node:test";
import assert from "node:assert/strict";
import { scale, week } from "@diary/core";
import { proteinProgress } from "../src/features/insights/proteinProgress";

test("progress checks the goal effective each day and excludes missing protein or absent goals", () => {
  const food = scale({
    name: "A",
    basis: 100,
    amount: 100,
    values: { protein: 30 },
  });
  const partial = scale({
    name: "B",
    basis: 100,
    amount: 100,
    values: { energy: 10 },
  });
  const { days } = week("2026-12-21", (day) =>
    day > "2026-12-24"
      ? []
      : [{ items: day === "2026-12-22" ? [food, partial] : [food] }],
  );
  assert.deepEqual(
    proteinProgress(days, (d) =>
      d === "2026-12-24" ? undefined : d === "2026-12-23" ? 40 : 30,
    ),
    { met: 1, tracked: 2, incomplete: 1 },
  );
});
