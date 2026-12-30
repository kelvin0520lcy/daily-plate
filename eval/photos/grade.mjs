// Score saved answers against the measured references. No network or cost.
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
export function quantile(list, q) {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

function total(items, key) {
  if (key === "grams") return items.reduce((sum, i) => sum + i.grams, 0);
  if (items.some((i) => i[key] == null)) return null;
  return items.reduce((sum, i) => sum + (i[key] * i.grams) / 100, 0);
}
export function values({ items }) {
  return {
    grams: total(items, "grams"),
    energy: total(items, "kcalPer100"),
    protein: total(items, "proteinPer100"),
  };
}

// "partial" is the right family with the defining ingredient missing.
export function identify(result, { match, family }) {
  const names = [result.dish ?? "", ...result.items.map((i) => i.name)];
  const says = (pattern) =>
    names.some((name) => new RegExp(pattern, "i").test(name));
  if (says(match)) return "match";
  return says(family) ? "partial" : "miss";
}

// Failed scans stay in the counts. Errors only cover answered scans.
export function score(cases, answers) {
  const answered = cases.flatMap((ref) => {
    const result = answers.get(ref.id)?.result;
    return result ? [{ ref, result, got: values(result) }] : [];
  });
  const report = { photos: cases.length, answered: answered.length };
  for (const key of ["grams", "energy", "protein"]) {
    const pairs = answered
      .filter(({ ref, got }) => ref[key] !== undefined && got[key] !== null)
      .map(({ ref, got }) => [ref[key], got[key]]);
    if (!pairs.length) continue;
    const relative = pairs
      .filter(([ref]) => ref > 0)
      .map(([ref, got]) => Math.abs(got - ref) / ref);
    report[key] = {
      n: pairs.length,
      mae: mean(pairs.map(([ref, got]) => Math.abs(got - ref))),
      bias: mean(pairs.map(([ref, got]) => got - ref)),
      medianPercent: 100 * quantile(relative, 0.5),
      within20: relative.filter((r) => r <= 0.2).length,
    };
  }
  const named = answered.filter(({ ref }) => ref.match);
  if (named.length) {
    report.identity = { match: 0, partial: 0, miss: 0 };
    for (const { ref, result } of named)
      report.identity[identify(result, ref)]++;
  }
  return report;
}
