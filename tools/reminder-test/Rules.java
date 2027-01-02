package expo.modules.platereminders;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.TimeZone;

/** Checks the reminder rules on fixed dates, without Android. */
final class Rules {
  private static String zone;

  private static long at(String local) {
    return LocalDateTime.parse(local).atZone(ZoneId.of(zone)).toInstant().toEpochMilli();
  }

  private static void due(int hour, int minute, String now, String expected) {
    int usual = hour * 60 + minute;
    long next = next(at(now), usual, usual);
    same(at(expected), next, "next " + hour + ":" + minute + " after " + now);
  }

  /** The next reminder with these minutes for today and the days after. Negative is off. */
  private static long next(long now, int... days) {
    long[] dues = new long[days.length];
    for (int day = 0; day < days.length; day++)
      if (days[day] >= 0) dues[day] = ReminderRules.due(day, days[day], 0, 0, now, TimeZone.getTimeZone(zone));
    return ReminderRules.next(dues, now);
  }

  private static void same(Object expected, Object actual, String what) {
    if (!expected.equals(actual))
      throw new AssertionError(what + ": expected " + expected + ", got " + actual);
  }

  /** The app's screens are tested with the same file. */
  private static void examples(String file) throws IOException {
    TimeZone here = TimeZone.getTimeZone(zone);
    for (String line : Files.readAllLines(Path.of(file))) {
      if (line.isBlank() || line.startsWith("#")) continue;
      String[] part = line.trim().split("\\s+");
      long now = at("2026-12-31T00:00");
      long meal = at("2026-12-31T" + part[0]);
      int minute = (int) ((meal - now) / ReminderRules.MINUTE);
      long chosen = at("2026-12-31T" + part[2]);
      long recorded = part[3].equals("-") ? 0 : at("2026-12-31T" + part[3]);
      long due = ReminderRules.due(0, minute, Integer.parseInt(part[1]), chosen, now, here);
      same(at("2026-12-31T" + part[4]), due, line);
      same(part[5].equals("yes"), ReminderRules.shows(due, recorded, chosen, due, here), line);
    }
  }

  public static void main(String[] args) throws IOException {
    zone = "Asia/Kuala_Lumpur";
    examples(args[0]);
    due(12, 30, "2026-12-31T09:00", "2026-12-31T12:30");
    due(12, 30, "2026-12-31T12:30", "2027-01-01T12:30");
    due(0, 0, "2026-12-31T23:59", "2027-01-01T00:00");
    TimeZone here = TimeZone.getTimeZone(zone);
    // Skipped today, later than usual tomorrow.
    long morning = at("2026-12-31T09:00");
    same(at("2027-01-01T14:00"), next(morning, -1, 14 * 60, 750), "own day");
    same(0L, next(morning, -1, -1, -1), "all off");
    same(at("2026-12-31T12:20"), ReminderRules.due(0, 750, 10, morning, morning, here), "10 minutes before");
    // Chosen at 12:25 for 12:30, which is too late to be 10 minutes before.
    long soon = at("2026-12-31T12:25");
    same(at("2026-12-31T12:30"), ReminderRules.due(0, 750, 10, soon, soon, here), "chosen too late");
    same(at("2027-01-01T12:20"), ReminderRules.due(1, 750, 10, soon, soon, here), "early again tomorrow");
    same(at("2026-12-31T00:00"), ReminderRules.due(0, 5, 10, 0, morning, here), "never the day before");
    same(true, ReminderRules.canWait(60, at("2026-12-31T22:59"), here), "snooze before midnight");
    same(false, ReminderRules.canWait(60, at("2026-12-31T23:00"), here), "snooze to midnight");

    same(at("2026-12-31T13:30"), ReminderRules.after(60, at("2026-12-31T12:30") + 59_999), "snooze drops the seconds");

    same(true, ReminderRules.roomy(1, 360), "small phone");
    same(false, ReminderRules.roomy(1.15f, 360), "small phone, larger text");
    same(true, ReminderRules.roomy(1.1f, 411), "normal phone, larger text");
    same(false, ReminderRules.roomy(1.4f, 411), "normal phone, large text");

    long lunch = at("2026-12-31T12:30");
    long meal = at("2026-12-31T11:50");
    same(true, ReminderRules.shows(lunch, 0, 0, lunch, here), "nothing recorded");
    same(false, ReminderRules.shows(lunch, meal, 0, lunch, here), "recorded before lunch");
    same(true, ReminderRules.shows(lunch, meal, at("2026-12-31T12:16"), lunch, here), "chosen after the meal");
    same(false, ReminderRules.shows(lunch, meal, at("2026-12-31T11:40"), lunch, here), "chosen before the meal");
    // A snack from 10:00 became lunch at 12:00, after lunch was set at 11:00.
    long snack = at("2026-12-31T10:00");
    long noon = at("2026-12-31T12:00");
    long learned = ReminderRules.learned(snack, 0, noon);
    same(false, ReminderRules.shows(lunch, learned, at("2026-12-31T11:00"), lunch, here), "snack became lunch");
    same(noon, ReminderRules.learned(snack, learned, lunch), "reported again");
    same(0L, ReminderRules.learned(0, learned, lunch), "lunch removed");
    // Android was late, or the phone was off, and lunch was recorded while it waited.
    long late = at("2026-12-31T13:10");
    same(false, ReminderRules.shows(lunch, at("2026-12-31T12:45"), 0, late, here), "recorded while late");
    same(true, ReminderRules.shows(lunch, 0, 0, late, here), "40 minutes late");
    same(false, ReminderRules.shows(lunch, 0, 0, at("2026-12-31T14:00"), here), "90 minutes late");
    same(true, ReminderRules.missed(lunch, late), "phone started 40 minutes later");
    same(false, ReminderRules.missed(lunch, at("2026-12-31T12:29")), "not due yet");
    same(false, ReminderRules.missed(0, 1000), "never set");
    long dinner = at("2026-12-31T23:48");
    same(true, ReminderRules.shows(dinner, 0, 0, at("2026-12-31T23:59"), here), "late, same day");
    same(false, ReminderRules.shows(dinner, 0, 0, at("2027-01-01T00:00"), here), "after midnight");

    // Clocks change on these days. The reminder keeps its time on the clock.
    zone = "Europe/London";
    due(8, 0, "2026-03-28T09:00", "2026-03-29T08:00");
    due(8, 0, "2026-10-24T09:00", "2026-10-25T08:00");
    // 1:30 does not exist here, so it moves on to 2:30.
    due(1, 30, "2026-03-28T09:00", "2026-03-29T02:30");
    System.out.println("Reminder rules checked.");
  }
}
