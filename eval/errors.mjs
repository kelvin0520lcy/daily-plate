export function summarize(rows) {
  const report = {
    attempts: rows.length,
    usable: rows.filter((r) => r.values != null).length,
  };
  for (const key of ["grams", "energy", "protein", "fat", "carbs", "sodium"]) {
    const errors = rows.flatMap(({ ref, values }) =>
      Number.isFinite(ref[key]) && Number.isFinite(values?.[key])
        ? [values[key] - ref[key]]
        : [],
    );
    const n = errors.length;
    const mean = (x) => (n ? x.reduce((sum, num) => sum + num, 0) / n : null);
    const absolute = errors.map(Math.abs);
    report[key] = {
      n,
      mae: mean(absolute),
      bias: mean(errors),
      worst: n ? Math.max(...absolute) : null,
    };
  }
  return report;
}
