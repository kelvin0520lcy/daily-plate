import { localDay, shift } from "@diary/core";

/** A morning starts at 5 am, so opening the diary at 1 am still belongs to the evening before. */
export const greetingDay = (now: Date) =>
  shift(localDay(now), now.getHours() < 5 ? -1 : 0);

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
