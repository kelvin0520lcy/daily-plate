import { localDay, shift } from "@diary/core";

export const mealTimes = ["breakfast", "lunch", "dinner"] as const;
export type MealTime = (typeof mealTimes)[number];
/** Minutes after midnight, on the phone's own clock. */
export type Plan = Record<
  MealTime,
  {
    on: boolean;
    minute: number;
    /** When the person last chose this time or turned it on, in milliseconds. */
    set?: number;
  }
>;
export type Postponed = { meal: MealTime; minute: number };
export type Came = Partial<Record<MealTime, number>>;
/** When this phone learned that each meal of today is recorded, in milliseconds. */
export type Recorded = Partial<Record<MealTime, number>>;
/** When the phone asks for the plan of the next day, if it does. */
export type Ask = { when: "never" | "evening" | "morning"; minute: number };
export interface Schedule {
  usual: Plan;
  /** Today or tomorrow, when that day differs from the usual times. */
  days: Record<string, Plan>;
  ask: Ask;
  before: Before;
}
/** How long before a meal to remind, and when that was chosen, in milliseconds. */
export type Before = { minutes: number; set?: number };

export const mealNames: Record<MealTime, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

/** Nothing is on until someone turns it on. */
export const noReminders: Schedule = {
  usual: {
    breakfast: { on: false, minute: 8 * 60 },
    lunch: { on: false, minute: 12 * 60 + 30 },
    dinner: { on: false, minute: 19 * 60 },
  },
  days: {},
  ask: { when: "never", minute: 21 * 60 },
  before: { minutes: 0 },
};
/** Late enough to know tomorrow, or early enough for breakfast. */
export const askTimes = { evening: 21 * 60, morning: 7 * 60 };

/** Reminders belong to the phone, not to a diary, so no backup or sync has them. */
export interface Reminders {
  read(): Schedule;
  save(schedule: Schedule): void;
  /** Whether Android will show them. */
  allowed(): boolean;
  /** Asks for permission where Android wants that. */
  allow(): Promise<boolean>;
  openPhoneSettings(): void;
  /** Opens the phone's clock, with what the time is for. */
  pickTime(minute: number, title: string): Promise<number | null>;
  /** A time as this phone writes it, such as 12:30 pm or 12:30. */
  clock(minute: number): string;
  /** Reports when breakfast, lunch and dinner were created, and returns when this phone learned of
   * each. They need no reminder after that. */
  recorded(day: string, times: Recorded): Recorded;
  /** Reminders postponed from their notification. */
  waiting(): Postponed[];
  /** Reminds again today at exactly this minute, and leaves the meal time alone. */
  postpone(meal: MealTime, minute: number): void;
  /** When a reminder of each meal was last shown, in milliseconds. */
  sent(): Came;
  /** When each meal's own reminder last came, in milliseconds. */
  came(): Came;
  /** What a tapped notification asks to open, once: a meal to add, such as "lunch", "photo/lunch" or
   * "ate/lunch", a day to plan, or a day and the
   * meal to move, such as "2026-12-31/lunch". */
  takeTap(): string | null;
  /** Calls when a tap may be waiting, which includes any return to the app. */
  onTap(answer: () => void): () => void;
  /** Calls when a notification changed the plan. */
  onChange(answer: () => void): () => void;
}

const isMinute = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < 24 * 60;

function readPlan(saved: unknown): Plan {
  const times = (saved ?? {}) as Partial<
    Record<MealTime, { on?: unknown; minute?: unknown; set?: unknown }>
  >;
  const one = (meal: MealTime) => {
    const { on, minute, set } = times[meal] ?? {};
    return isMinute(minute)
      ? {
          on: on === true,
          minute,
          ...(typeof set === "number" ? { set } : undefined),
        }
      : noReminders.usual[meal];
  };
  return {
    breakfast: one("breakfast"),
    lunch: one("lunch"),
    dinner: one("dinner"),
  };
}

/** A saved schedule, with anything missing or damaged turned off. */
export function readSchedule(text: string | null): Schedule {
  let saved: Partial<Record<keyof Schedule, object | null>>;
  try {
    saved = JSON.parse(text ?? "{}") ?? {};
  } catch {
    saved = {};
  }
  const before = saved.before as Before | undefined;
  const { when, minute } = (saved.ask ?? {}) as Partial<Ask>;
  return {
    usual: readPlan(saved.usual),
    days: Object.fromEntries(
      Object.entries(saved.days ?? {}).map(([day, plan]) => [
        day,
        readPlan(plan),
      ]),
    ),
    ask:
      (when === "evening" || when === "morning") && isMinute(minute)
        ? { when, minute }
        : noReminders.ask,
    before: isMinute(before?.minutes) ? before : noReminders.before,
  };
}

export const planFor = ({ usual, days }: Schedule, day: string) =>
  days[day] ?? usual;

/** The schedule with a plan for one day, or back on the usual times without one. */
export function withDay(
  schedule: Schedule,
  day: string,
  plan: Plan | undefined,
  today: string,
): Schedule {
  const days = Object.fromEntries(
    Object.entries({ ...schedule.days, [day]: plan }).filter(
      (entry): entry is [string, Plan] => !!entry[1] && entry[0] >= today,
    ),
  );
  return { ...schedule, days };
}

export function planInWords(plan: Plan, clock: (minute: number) => string) {
  const on = mealTimes.filter((meal) => plan[meal].on);
  if (!on.length) return "Off";
  return on
    .map((meal) => mealNames[meal] + " " + clock(plan[meal].minute))
    .join(", ");
}

const anyOn = (plan: Plan) => mealTimes.some((meal) => plan[meal].on);

/** Whether someone uses reminders at all, so that Today can leave them out. */
export const inUse = ({ usual, days, ask }: Schedule) =>
  ask.when !== "never" || [usual, ...Object.values(days)].some(anyOn);

/** The plan of a day, with postponed reminders at their later time. */
export function withPostponed(plan: Plan, waiting: Postponed[]) {
  const later = { ...plan };
  for (const { meal, minute } of waiting)
    later[meal] = { ...plan[meal], minute };
  return later;
}

/** What Settings says about the schedule. Today comes first when it differs. */
export function scheduleInWords(
  schedule: Schedule,
  clock: (minute: number) => string,
  today: string,
  waiting: Postponed[] = [],
) {
  const usual = planInWords(schedule.usual, clock);
  const now = planInWords(
    withPostponed(planFor(schedule, today), waiting),
    clock,
  );
  if (now !== usual) return "Today: " + now;
  if (anyOn(schedule.usual)) return usual;
  return inUse(schedule) ? "Planned day by day" : "Off";
}

/** When a reminder comes, as `due` in ReminderRules.java decides it. */
export function remindAt(
  { before }: Schedule,
  { minute, set = 0 }: Plan[MealTime],
  day: string,
) {
  const early = Math.max(0, minute - before.minutes);
  const at = new Date(day + "T00:00");
  at.setHours(0, early);
  return Math.max(set, before.set ?? 0) > at.getTime() ? minute : early;
}

/**
 * Whether today's meal is recorded already, so its reminder stays away. A time chosen after that
 * still comes. `shows` in ReminderRules.java decides the same.
 */
export const isAnswered = (
  plan: Plan,
  meal: MealTime,
  recorded: Recorded = {},
) => (recorded[meal] ?? 0) > (plan[meal].set ?? 0);

/** The minute when the phone reminded of a meal that day, unless its time was chosen after that. */
export function remindedAt(
  plan: Plan,
  meal: MealTime,
  day: string,
  sent: Came,
) {
  const at = new Date(sent[meal] ?? 0);
  if (+at <= (plan[meal].set ?? 0) || localDay(at) !== day) return undefined;
  return at.getHours() * 60 + at.getMinutes();
}

/** The next reminder today, postponed or not, or else the first one tomorrow. */
export function nextReminder(
  schedule: Schedule,
  today: string,
  minute: number,
  recorded: Recorded = {},
  waiting: Postponed[] = [],
  came: Came = {},
) {
  // One that came is over, even if "before" has changed since.
  const isOver = (day: string, meal: MealTime, set = 0) => {
    const at = came[meal] ?? 0;
    return at > set && localDay(new Date(at)) === day;
  };
  const coming = (day: string, after: number, done?: Recorded) => {
    const plan = planFor(schedule, day);
    const own = mealTimes
      .filter((meal) => plan[meal].on && !isOver(day, meal, plan[meal].set))
      .map((meal) => ({
        meal,
        day,
        minute: plan[meal].minute,
        at: remindAt(schedule, plan[meal], day),
        again: false,
      }))
      .filter((one) => one.at > after);
    const later = (day === today ? waiting : []).map((one) => ({
      ...one,
      day,
      at: one.minute,
      again: true,
    }));
    return [...own, ...later]
      .filter(({ meal }) => !isAnswered(plan, meal, done))
      .sort((a, b) => a.at - b.at)[0];
  };
  return coming(today, minute, recorded) ?? coming(shift(today, 1), -1);
}
