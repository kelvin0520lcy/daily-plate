import { shift } from "@diary/core";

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
/** When the phone asks for the plan of the next day, if it does. */
export type Ask = { when: "never" | "evening" | "morning"; minute: number };
export interface Schedule {
  usual: Plan;
  /** Today or tomorrow, when that day differs from the usual times. */
  days: Record<string, Plan>;
  ask: Ask;
}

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
  pickTime(minute: number): Promise<number | null>;
  /** A time as this phone writes it, such as 12:30 pm or 12:30. */
  clock(minute: number): string;
  /** When today's last meal was logged, in milliseconds, or 0 without one. */
  logged(at: number): void;
  /** A reminder postponed from its notification. */
  waiting(): { meal: MealTime; minute: number } | null;
  /** What a tapped notification asks to open, once: "log", or a day to plan. */
  takeTap(): string | null;
  /** Calls when a tap may be waiting, which includes any return to the app. */
  onTap(answer: () => void): () => void;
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

/** What Settings says about the schedule. */
export function scheduleInWords(
  schedule: Schedule,
  clock: (minute: number) => string,
) {
  if (anyOn(schedule.usual)) return planInWords(schedule.usual, clock);
  return inUse(schedule) ? "Planned day by day" : "Off";
}

/** The same two hours as `QUIET` in ReminderRules.java. */
const quiet = 120 * 60000;

const dueAt = (day: string, minute: number) => {
  const at = new Date(day + "T00:00");
  at.setHours(0, minute);
  return at.getTime();
};

/**
 * Whether the last meal keeps a reminder quiet, as `shows` in ReminderRules.java decides it. A
 * time chosen after that meal still comes.
 */
export function isSkipped(
  plan: Plan,
  meal: MealTime,
  day: string,
  /** When the last meal was logged, in milliseconds, or 0. */
  logged: number,
) {
  const { on, minute, set = 0 } = plan[meal];
  const due = dueAt(day, minute);
  return on && logged <= due && logged > due - quiet && logged > set;
}

/** The next reminder today, or else the first one tomorrow, and one that will be skipped. */
export function nextReminder(
  schedule: Schedule,
  today: string,
  now: number,
  logged = 0,
) {
  const coming = (day: string) =>
    mealTimes
      .map((meal) => ({ meal, day, ...planFor(schedule, day)[meal] }))
      .filter((next) => next.on && dueAt(day, next.minute) > now)
      .sort((a, b) => a.minute - b.minute);
  const skips = ({ meal, day }: { meal: MealTime; day: string }) =>
    isSkipped(planFor(schedule, day), meal, day, logged);
  const left = coming(today);
  return {
    next:
      left.find((one) => !skips(one)) ??
      coming(shift(today, 1)).find((one) => !skips(one)),
    skipped: left.find(skips),
  };
}
