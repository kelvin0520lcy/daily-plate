import assert from "node:assert/strict";
import { test } from "node:test";
import { amount, dayName, guide, monthGrid, shortDay } from "../src/index";

test("dates read naturally and keep the year when it differs", () => {
  assert.equal(dayName("2026-12-30", "2026-12-30"), "Today");
  assert.equal(dayName("2026-12-31", "2027-01-01"), "Yesterday");
  assert.match(shortDay("2026-12-28", "2026-12-30"), /^Mon,? 28 Dec$/);
  assert.match(shortDay("2026-12-28", "2027-01-05"), /2026$/);
  assert.equal(shortDay("2026-02-31"), "2026-02-31");
});
test("a month grid starts on Monday and holds every date once", () => {
  for (const [day, length] of [
    ["2028-02-10", 29],
    ["2026-03-01", 31],
    ["2026-12-30", 31],
  ] as const) {
    const weeks = monthGrid(day);
    assert.ok(weeks.every((week) => week.length === 7));
    const days = weeks.flat().filter(Boolean);
    assert.equal(new Set(days).size, length);
    assert.equal(days[0], day.slice(0, 8) + "01");
  }
  assert.equal(monthGrid("2026-03-01")[0]!.indexOf("2026-03-01"), 6);
});
test("energy and sodium round for display without hiding small amounts", () => {
  assert.equal(amount("energy", 1166.94), "1,167");
  assert.equal(amount("sodium", 0.4), "<1");
  assert.equal(amount("energy", 0), "0");
  assert.equal(amount("protein", 48.24), "48.2");
  assert.equal(amount("energy", null), "—");
  assert.match(
    guide("sodium", 998.4, true, {}),
    /^50% of the adult 2,000 mg limit, 1,002 mg left$/,
  );
});
