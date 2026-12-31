import type { week } from "@diary/core";

// Goals can change midweek. Missing protein on any ingredient makes a
// day's comparison incomplete, even when other entries have data.
export function proteinProgress(
  days: ReturnType<typeof week>["days"],
  goal: (date: string) => number | undefined,
  today: string,
) {
  let tracked = 0,
    met = 0,
    incomplete = 0;
  for (const d of days) {
    if (!d.meals.length) continue;
    const target = goal(d.day);
    if (!target || target <= 0) continue;
    const { value, known, count } = d.values.protein;
    // Today can still reach its goal, so it only counts once it has.
    if (d.day >= today && !(value !== null && value >= target)) continue;
    if (value === null || known !== count) {
      incomplete++;
      continue;
    }
    tracked++;
    if (value >= target) met++;
  }
  return { tracked, met, incomplete };
}
