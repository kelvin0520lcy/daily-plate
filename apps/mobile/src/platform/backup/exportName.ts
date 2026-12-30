export function exportName(
  format: "plate" | "csv" | "json",
  time = new Date(),
) {
  const type = { plate: "Backup", csv: "Summary", json: "Diary" }[format];
  const date = time.toISOString().replace("T", "_").replaceAll(":", "-");
  return "DailyPlate-" + type + "-" + date + "." + format;
}
