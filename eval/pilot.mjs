import { readFileSync } from "node:fs";

function requireValid(value) {
  if (!value) throw Error("Invalid pilot observations");
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
function fields(row, names) {
  requireValid(
    row &&
      typeof row === "object" &&
      !Array.isArray(row) &&
      Object.keys(row).length === names.length &&
      names.every((name) => Object.hasOwn(row, name)),
  );
}

const tasks = ["fresh", "repeat", "manual"];
function validateDays(days) {
  requireValid(Array.isArray(days) && days.length === 14);
  for (const [i, row] of days.entries()) {
    fields(row, ["day", "build", "corrections", ...tasks]);
    requireValid(
      row.day === i + 1 &&
        count(row.build) &&
        row.build > 0 &&
        row.build === days[0].build,
    );
    let confirmed = 0;
    for (const key of tasks) {
      requireValid(Array.isArray(row[key]));
      for (const ms of row[key]) {
        if (ms === null) continue;
        requireValid(count(ms) && ms > 0 && ms <= 86400000);
        confirmed++;
      }
    }
    requireValid(count(row.corrections) && row.corrections <= confirmed);
  }
}

function timing(values) {
  const times = values.filter((ms) => ms !== null).sort((a, b) => a - b);
  const confirmed = times.length;
  const middle = Math.floor(confirmed / 2);
  return {
    attempts: values.length,
    confirmed,
    completion: values.length ? confirmed / values.length : null,
    medianMs: !confirmed
      ? null
      : confirmed % 2
        ? times[middle]
        : (times[middle - 1] + times[middle]) / 2,
  };
}
function period(days) {
  const meals = days.map((row) =>
    tasks.reduce(
      (sum, key) => sum + row[key].filter((ms) => ms !== null).length,
      0,
    ),
  );
  return {
    activeDays: meals.filter((n) => n >= 2).length,
    missedDays: meals.filter((n) => n === 0).length,
    corrections: days.reduce((n, row) => n + row.corrections, 0),
    ...Object.fromEntries(
      tasks.map((key) => [key, timing(days.flatMap((row) => row[key]))]),
    ),
  };
}

function reconciled(months) {
  requireValid(Array.isArray(months) && [1, 2].includes(months.length));
  let missing = false,
    failed = false;
  for (const row of months) {
    fields(row, ["gateway", "provider"]);
    requireValid(
      count(row.gateway) && (row.provider === null || count(row.provider)),
    );
    if (row.provider === null) missing = true;
    if (
      row.gateway > 5000000 ||
      (row.provider !== null && row.provider !== row.gateway)
    )
      failed = true;
  }
  return failed ? false : missing ? null : true;
}

export function summarize(input) {
  fields(input, ["days", "months"]);
  const { days, months } = input;
  validateDays(days);
  const total = period(days);
  return {
    build: days[0].build,
    weeks: [period(days.slice(0, 7)), period(days.slice(7))],
    total,
    adoption: total.activeDays >= 10,
    speed: tasks.every((key) => total[key].confirmed > 0)
      ? total.fresh.medianMs < 20000 && total.repeat.medianMs < 5000
      : null,
    cost: reconciled(months),
  };
}

if (import.meta.main) {
  try {
    const data = JSON.parse(readFileSync(0, "utf8"));
    console.log(JSON.stringify(summarize(data), null, 2));
  } catch {
    // Avoid echoing private input in JSON parse errors.
    console.error(
      "Invalid pilot input. Check the 14-day format in eval/README.md.",
    );
    process.exitCode = 1;
  }
}
