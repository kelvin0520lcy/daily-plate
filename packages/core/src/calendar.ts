export function localDay(now: Date) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + "T12:00:00Z");
  return (
    Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day
  );
}
export function shift(day: string, offset: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function dayName(day: string, today: string) {
  if (day === today) return "Today";
  if (day === shift(today, -1)) return "Yesterday";
  return shortDay(day, today);
}
export function dayInSentence(day: string, today: string) {
  return day >= shift(today, -1) && day <= today
    ? dayName(day, today).toLowerCase()
    : shortDay(day, today);
}
export function shortDay(day: string, today?: string) {
  if (!validDay(day)) return day;
  return new Date(day + "T12:00:00Z")
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(today && day.slice(0, 4) !== today.slice(0, 4)
        ? { year: "numeric" }
        : {}),
      timeZone: "UTC",
    })
    .replace(",", "");
}
export function monthName(day: string) {
  return new Date(day.slice(0, 8) + "01T12:00:00Z").toLocaleDateString(
    "en-GB",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );
}
// Monday-first rows. Blank cells pad the first and last week.
export function monthGrid(day: string) {
  const first = day.slice(0, 8) + "01";
  const lead = (new Date(first + "T12:00:00Z").getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = shift(d, 1))
    cells.push(d);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) =>
    cells.slice(i * 7, i * 7 + 7),
  );
}
