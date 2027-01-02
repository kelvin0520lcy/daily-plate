import {
  amount,
  display,
  type Food,
  kindAt,
  mealKinds,
  type MealKind,
  type Purchase,
  validDay,
  type Snapshot,
  scale,
  totals,
} from "@diary/core";

interface Metadata {
  photo?: string;
  labels?: { point: { x: number; y: number } | null; uncertain: boolean }[];
  /** What the meal is called. Without one, its foods name it. */
  caption?: string;
  /** The foods started as a recipe estimate, not as separate entries. */
  recipe?: true;
  /**
   * Logged without a photo or a scale, so its portion is a guess. Keeps the
   * normal portion it was measured from, unless its foods were edited.
   */
  memory?: true | { served: Food[] };
  purchase?: Purchase;
  stall?: string;
  /** As chosen or agreed to when it was saved. Use `kindOf` to read it. */
  kind?: MealKind;

  id: string;
  revision: number;
  day: string;
  createdAt: string;
  zone: string;
}
export interface Meal extends Metadata {
  items: Snapshot[];
}
export interface Save extends Metadata {
  operation: string;
  foods: Food[];
}
/** The one meal in progress, kept on this phone and out of backups and sync. */
export interface Unfinished {
  read(): { text: string; until: number } | undefined;
  write(text: string, until: number): void;
  clear(): void;
}
export interface Diary {
  unfinished?: Unfinished;
  recentPhotos?(): Meal[];
  recentEntries?(): Meal[];
  /** The label last logged with this barcode, and the portion eaten then. */
  packaged?(barcode: string): Food | undefined;
  list(day: string, includePhotos?: boolean): Meal[];
  save(command: Save): void;
  remove(operation: string, id: string, revision: number): void;
}
export class StaleMeal extends Error {
  constructor() {
    super("This meal has changed. Reload the diary before editing again.");
  }
}
export { localDay, validDay, shift } from "@diary/core";
export function preview(day: string, foods: Food[]) {
  if (!validDay(day)) throw new Error("Enter a valid date as YYYY-MM-DD.");
  if (!foods.length) throw new Error("Add a food first.");
  if (foods.length > 1 && foods.some((f) => f.batch))
    throw Error(
      "Log the recipe on its own to avoid counting ingredients twice.",
    );
  return foods.map(scale);
}

/** The hour on the clock where a meal was logged, if it was on its own day. */
export function hourLogged({
  createdAt,
  zone,
  day,
}: Pick<Meal, "createdAt" | "zone" | "day">) {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return;
  try {
    const clock = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: zone || undefined,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(at)
        .map(({ type, value }) => [type, value]),
    );
    // Entered on another day, so the clock says nothing about the meal.
    if (clock.year + "-" + clock.month + "-" + clock.day !== day) return;
    return Number(clock.hour);
  } catch {
    // A phone without this time zone still shows the meal, just not its time.
    return;
  }
}

/**
 * Which meal of the day it was. One saved without a kind goes by the time it
 * was logged, or has none if that was on another day.
 */
export function kindOf(
  meal: Pick<Meal, "kind" | "createdAt" | "zone" | "day">,
): MealKind | undefined {
  if (meal.kind) return meal.kind;
  const hour = hourLogged(meal);
  return hour === undefined ? undefined : kindAt(hour);
}

/** The kind a meal is listed under. One without a known kind joins Other. */
export const listedAs = (meal: Meal) => kindOf(meal) ?? "other";

/** From breakfast on, and each kind in the order it was logged. */
export const inOrder = (meals: Meal[]) =>
  [...meals].sort(
    (a, b) =>
      mealKinds.indexOf(listedAs(a)) - mealKinds.indexOf(listedAs(b)) ||
      a.createdAt.localeCompare(b.createdAt),
  );

// Builds before this moment saved positions that often missed the food.
const reliableSince = "2026-12-30T11:00:00";

/** Photo labels, without the unreliable positions of older meals. */
export function trustedLabels({
  labels,
  createdAt,
}: Pick<Meal, "labels" | "createdAt">) {
  return createdAt >= reliableSince
    ? labels
    : labels?.map((label) => ({ ...label, point: null }));
}

/**
 * Mean sodium of the days that have any. A food without a value makes the
 * result a minimum rather than dropping the whole day. Needs two days.
 */
export function averageSodium(days: Meal[][]) {
  const known = days
    .map((meals) => totals(meals.flatMap((m) => m.items)).sodium)
    .filter((day) => day.value !== null);
  if (known.length < 2) return undefined;
  return {
    value: known.reduce((sum, day) => sum + day.value!, 0) / known.length,
    days: known.length,
    complete: known.every((day) => day.known === day.count),
  };
}
/**
 * How far a portion from memory may be off. Of 32 servings of four dishes
 * weighed at Singapore stalls, 29 were within a quarter of their dish's median.
 * See docs/decisions/log-from-memory.md.
 */
const spread = 0.25;
/** Such as "640 to 1,070 kcal", or nothing when a value is missing. */
export function likelyEnergy(items: Snapshot[]) {
  const { value, known, count } = totals(items).energy;
  if (!value || known < count) return "";
  const near = (n: number) => amount("energy", Math.round(n / 10) * 10);
  return (
    near(value * (1 - spread)) + " to " + near(value * (1 + spread)) + " kcal"
  );
}
/** What the whole meal weighs, such as "395 g". */
export function weightOf({ items }: Pick<Meal, "items">) {
  return display(items.reduce((sum, food) => sum + food.amount, 0)) + " g";
}
/** Such as "At least 420 kcal", or nothing when no value is known. */
export function energyOf(items: Snapshot[]) {
  const { value, known, count } = totals(items).energy;
  if (value === null) return "";
  return (known < count ? "At least " : "") + amount("energy", value) + " kcal";
}
