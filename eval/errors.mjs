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

// Identification is an independent reviewer judgement. A plausible total
// or even a perfect weighed replay must never promote a wrong dish.
export function reviewedDrafts(rows) {
  const counts = {
    attempts: rows.length,
    match: 0,
    partial: 0,
    miss: 0,
    unreviewed: 0,
    failed: 0,
    within20Percent: 0,
    matchWithin20Percent: 0,
  };
  for (const { identification, draft, ref } of rows) {
    if (
      identification !== undefined &&
      !["match", "partial", "miss"].includes(identification)
    )
      throw Error("Invalid identification grade");
    if (!draft) {
      counts.failed++;
      continue;
    }
    counts[identification ?? "unreviewed"]++;
    if (Math.abs(draft.grams - ref.grams) <= ref.grams * 0.2) {
      counts.within20Percent++;
      if (identification === "match") counts.matchWithin20Percent++;
    }
  }
  return counts;
}
