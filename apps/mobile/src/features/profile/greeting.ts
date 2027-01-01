import { localDay } from "@diary/core";

const hour = 60 * 60 * 1000;

/** A morning starts at 5 am, so opening the diary at 1 am still belongs to the evening before. */
export const greetingDay = (now: Date) =>
  localDay(new Date(now.getTime() - 5 * hour));

/** Such as "Good morning, Kelvin". Nothing late at night without a name. */
export function greetingFor(now: Date, name?: string) {
  const at = now.getHours();
  const words =
    at < 5 || at >= 22
      ? name && "Hi"
      : at < 12
        ? "Good morning"
        : at < 17
          ? "Good afternoon"
          : "Good evening";
  return words && name ? words + ", " + name : words || undefined;
}
