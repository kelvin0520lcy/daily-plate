import type { PersonStore } from "../src/book";
import { greetingDay } from "../src/features/profile/greeting";

/** Someone who was greeted today already, unless a test says otherwise. */
export function personStore(
  name?: string,
  greeted: string | undefined = greetingDay(new Date()),
): PersonStore {
  return {
    name: () => name,
    rename: (next) => {
      name = next || undefined;
      if (name) greeted = undefined;
    },
    greeted: () => greeted,
    greet: (day) => {
      greeted = day;
    },
  };
}
