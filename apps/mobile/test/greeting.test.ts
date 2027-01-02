import test from "node:test";
import assert from "node:assert/strict";
import { greetingDay, greetingFor } from "../src/features/profile/greeting";

test("a day's greeting starts at 5:00, also when the clocks change", () => {
  const before = process.env.TZ;
  for (const [zone, cases] of Object.entries({
    "Europe/London": [
      ["2027-03-28T04:59", "2027-03-27"],
      ["2027-03-28T05:00", "2027-03-28"],
      ["2027-03-28T05:30", "2027-03-28"],
      ["2027-10-31T04:30", "2027-10-30"],
      ["2027-10-31T04:59", "2027-10-30"],
      ["2027-10-31T05:00", "2027-10-31"],
    ],
    "Asia/Kuala_Lumpur": [
      ["2027-01-01T04:59", "2026-12-31"],
      ["2027-01-01T05:00", "2027-01-01"],
    ],
  })) {
    process.env.TZ = zone;
    for (const [time, day] of cases as [string, string][])
      assert.equal(greetingDay(new Date(time)), day, zone + " " + time);
  }
  process.env.TZ = before ?? "";
  if (before === undefined) delete process.env.TZ;
});

test("greetings follow the time of day", () => {
  const at = (hour: number, name?: string) =>
    greetingFor(new Date(2027, 0, 1, hour), name);
  assert.equal(at(4, "Kelvin"), "Hi, Kelvin");
  assert.equal(at(5, "Kelvin"), "Good morning, Kelvin");
  assert.equal(at(12), "Good afternoon");
  assert.equal(at(17), "Good evening");
  assert.equal(at(22), undefined);
});
