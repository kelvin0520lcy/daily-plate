import assert from "node:assert/strict";
import test from "node:test";
import { summarize } from "./pilot.mjs";

const sample = () => ({
  days: Array.from({ length: 14 }, (_, i) => ({
    day: i + 1,
    build: 26,
    manual: [],
    fresh: i < 10 ? [17500, null] : [],
    repeat: i < 10 ? [4200] : [],
    corrections: i < 10 ? 1 : 0,
  })),
  months: [{ gateway: 5000000, provider: 5000000 }],
});

test("trial counts abandonments, repeat reuse and explicit missed days", () => {
  const input = sample();
  const result = summarize(input);
  assert.deepEqual(
    result.weeks.map((w) => w.activeDays),
    [7, 3],
  );
  assert.equal(result.total.activeDays, 10);
  assert.equal(result.total.missedDays, 4);
  assert.equal(result.total.corrections, 10);
  assert.equal(result.adoption, true);
  assert.equal(result.total.manual.medianMs, null);
  assert.equal(result.speed, null);
  assert.equal(result.cost, true);
  assert.deepEqual(result.total.fresh, {
    attempts: 20,
    confirmed: 10,
    completion: 0.5,
    medianMs: 17500,
  });
  input.days[9].repeat = [null];
  assert.equal(summarize(input).adoption, false);
});
test("compare successful times against strict thresholds with a manual baseline", () => {
  const input = sample();
  input.days[0].manual = [21000];
  assert.equal(summarize(input).speed, true);
  for (const d of input.days) d.fresh = [15000, 25000];
  assert.equal(summarize(input).total.fresh.medianMs, 20000);
  assert.equal(summarize(input).speed, false);
  for (const d of input.days) {
    d.fresh = [12500];
    d.repeat = [5000];
  }
  assert.equal(summarize(input).speed, false);
  for (const d of input.days) d.repeat = [null];
  assert.equal(summarize(input).speed, null);
});
test("each Singapore month must reconcile separately and include provider evidence", () => {
  const input = sample();
  input.months.push({ gateway: 3, provider: null });
  assert.equal(summarize(input).cost, null);
  input.months[1].provider = 2;
  assert.equal(summarize(input).cost, false);
  input.months[1].provider = 3;
  assert.equal(summarize(input).cost, true);
  input.months[0] = { gateway: 5000001, provider: 5000001 };
  assert.equal(summarize(input).cost, false);
});
test("reject incomplete observations, mixed builds, unexpected personal fields and malformed counts", () => {
  for (const change of [
    (x) => x.days.pop(),
    (x) => (x.days[1].day = 1),
    (x) => (x.days[2].build = 27),
    (x) => (x.days[4].name = "synthetic"),
    (x) => (x.days[6].manual = [-1]),
    (x) => (x.days[11].corrections = 1),
    (x) => (x.months = []),
    (x) => (x.months[0].gateway = 0.1),
    (x) => (x.days[1].repeat = [0]),
    (x) => (x.days[1].repeat = [NaN]),
  ]) {
    const input = sample();
    change(input);
    assert.throws(() => summarize(input), /Invalid pilot/);
  }
});
