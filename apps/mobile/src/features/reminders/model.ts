export const mealTimes = ["breakfast", "lunch", "dinner"] as const;
export type MealTime = (typeof mealTimes)[number];
/** Minutes after midnight, on the phone's own clock. */
export type Plan = Record<MealTime, { on: boolean; minute: number }>;

export const mealNames: Record<MealTime, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

/** Nothing is on until someone turns it on. */
export const noReminders: Plan = {
  breakfast: { on: false, minute: 8 * 60 },
  lunch: { on: false, minute: 12 * 60 + 30 },
  dinner: { on: false, minute: 19 * 60 },
};

/** Reminders belong to the phone, not to a diary, so no backup or sync has them. */
export interface Reminders {
  read(): Plan;
  save(plan: Plan): void;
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
  /** True once for each reminder that was tapped. */
  takeTap(): boolean;
  onTap(answer: () => void): () => void;
}

/** A saved plan, with anything missing or damaged turned off. */
export function readPlan(text: string | null): Plan {
  let saved: Partial<Record<MealTime, { on?: unknown; minute?: unknown }>>;
  try {
    saved = JSON.parse(text ?? "{}") ?? {};
  } catch {
    saved = {};
  }
  const one = (meal: MealTime) => {
    const { on, minute } = saved[meal] ?? {};
    return typeof minute === "number" &&
      Number.isInteger(minute) &&
      minute >= 0 &&
      minute < 24 * 60
      ? { on: on === true, minute }
      : noReminders[meal];
  };
  return {
    breakfast: one("breakfast"),
    lunch: one("lunch"),
    dinner: one("dinner"),
  };
}

/** What Settings says about the plan. */
export function planInWords(plan: Plan, clock: (minute: number) => string) {
  const on = mealTimes.filter((meal) => plan[meal].on);
  if (!on.length) return "Off";
  return on
    .map((meal) => mealNames[meal] + " " + clock(plan[meal].minute))
    .join(", ");
}
