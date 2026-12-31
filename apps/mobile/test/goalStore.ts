import type { Goals } from "@diary/core";
import type { Targets } from "../src/book";

/** The same goals on every day, with no history. */
export function goalStore(
  goals: Partial<Goals> | (() => Partial<Goals>) = {},
  set: Targets["set"] = jest.fn(),
): Targets {
  const effective = (day: string): Goals => ({
    day,
    targets: {},
    limits: {},
    pins: [],
    ...(typeof goals === "function" ? goals() : goals),
  });
  return { effective, lookup: () => effective, history: () => [], set };
}
