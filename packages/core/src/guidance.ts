import {
  amount,
  display,
  nutrients,
  type Nutrient,
  type Values,
} from "./nutrition";
// Truncate progress without rounding an unmet target up to 100%.
export function percentOf(value: number, target: number) {
  if (!(target > 0) || !Number.isFinite(value)) return 0;
  const raw = Math.max(0, (value * 100) / target);
  const percent = Math.floor(raw + Number.EPSILON * raw);
  return value < target ? Math.min(99, percent) : percent;
}
// General adult comparisons only. See docs/phases/phase-8.md for sources.
export function guide(
  k: Nutrient,
  n: number | null,
  complete: boolean,
  targets: Values,
) {
  const unit = " " + nutrients[k].unit;
  const kcal = targets.energy ?? 2000;
  const custom = targets[k];
  const basis = targets.energy ? "your energy goal" : "2000 kcal";
  if (custom == null) {
    if (k === "sugar")
      return "Includes naturally occurring sugar. Free sugar limits don’t apply to this total.";
    if (k === "energy") return "Needs vary. Set your own daily goal.";
    if (k === "protein" || k === "carbs") {
      const [lo, hi] = k === "protein" ? [0.1, 0.15] : [0.45, 0.75];
      return (
        "Adults need about " +
        display((kcal * lo) / 4) +
        "–" +
        display((kcal * hi) / 4) +
        " g a day at " +
        basis +
        "."
      );
    }
  }
  const limit = ["sodium", "saturatedFat", "fat", "sugar"].includes(k);
  const target =
    custom ??
    (k === "sodium"
      ? 2000
      : k === "fibre"
        ? 25
        : (kcal * (k === "fat" ? 0.3 : 0.1)) / 9);
  const mark =
    (custom != null ? "your " : "the adult ") +
    amount(k, target) +
    unit +
    (limit ? " limit" : " goal");
  const heading =
    (custom != null ? "Your " : "The adult ") +
    (limit ? "limit is " : "goal is ") +
    amount(k, target) +
    unit;
  if (n === null || target <= 0) return heading;
  const diff = target - n;
  const delta = amount(k, Math.abs(diff)) + unit;
  if (!complete)
    return (
      heading +
      (limit && diff < 0 ? ", at least " + delta + " over" : "") +
      ". Some values are missing."
    );
  const status = limit
    ? diff < 0
      ? delta + " over"
      : diff === 0
        ? "limit reached"
        : delta + " left"
    : diff <= 0
      ? "goal met"
      : delta + " to go";
  return percentOf(n, target) + "% of " + mark + ", " + status;
}
