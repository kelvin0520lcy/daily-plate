package expo.modules.platereminders;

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
    long next = ReminderRules.next(new int[] {usual, usual}, at(now), TimeZone.getTimeZone(zone));
    same(at(expected), next, "next " + hour + ":" + minute + " after " + now);
  }

  private static void same(Object expected, Object actual, String what) {
    if (!expected.equals(actual))
      throw new AssertionError(what + ": expected " + expected + ", got " + actual);
  }

  public static void main(String[] args) {
    zone = "Asia/Kuala_Lumpur";
    due(12, 30, "2026-12-31T09:00", "2026-12-31T12:30");
    due(12, 30, "2026-12-31T12:30", "2027-01-01T12:30");
    due(0, 0, "2026-12-31T23:59", "2027-01-01T00:00");
    TimeZone here = TimeZone.getTimeZone(zone);
    // Skipped today, later than usual tomorrow.
    int[] changed = {-1, 14 * 60, 750};
    same(at("2027-01-01T14:00"), ReminderRules.next(changed, at("2026-12-31T09:00"), here), "own day");
    same(0L, ReminderRules.next(new int[] {-1, -1, -1}, at("2026-12-31T09:00"), here), "all off");
    same(true, ReminderRules.canWait(60, at("2026-12-31T22:59"), here), "snooze before midnight");
    same(false, ReminderRules.canWait(60, at("2026-12-31T23:00"), here), "snooze to midnight");

    long lunch = at("2026-12-31T12:30");
    same(true, ReminderRules.shows(lunch, 0, 0, lunch, here), "nothing logged");
    same(false, ReminderRules.shows(lunch, at("2026-12-31T10:31"), 0, lunch, here), "logged before lunch");
    same(true, ReminderRules.shows(lunch, at("2026-12-31T10:30"), 0, lunch, here), "breakfast long ago");
    // Android was late, and lunch was logged while it waited.
    long late = at("2026-12-31T13:10");
    same(false, ReminderRules.shows(lunch, at("2026-12-31T12:45"), 0, late, here), "logged while late");
    same(true, ReminderRules.shows(lunch, 0, 0, late, here), "40 minutes late");
    same(false, ReminderRules.shows(lunch, 0, 0, at("2026-12-31T14:00"), here), "90 minutes late");
    same(true, ReminderRules.missed(lunch, late), "phone started 40 minutes later");
    same(false, ReminderRules.missed(lunch, at("2026-12-31T12:29")), "not due yet");
    same(false, ReminderRules.missed(0, 1000), "never set");
    // Logged 94 minutes before lunch, but the phone started 35 minutes after it.
    long started = at("2026-12-31T13:05");
    same(false, ReminderRules.shows(lunch, at("2026-12-31T10:56"), 0, started, here), "logged before due");
    long dinner = at("2026-12-31T23:48");
    same(true, ReminderRules.shows(dinner, 0, 0, at("2026-12-31T23:59"), here), "late, same day");
    same(false, ReminderRules.shows(dinner, 0, 0, at("2027-01-01T00:00"), here), "after midnight");
    // Logged at 11:50, then a time was chosen at 12:16 or had been at 11:40.
    long meal = at("2026-12-31T11:50");
    same(true, ReminderRules.shows(lunch, meal, at("2026-12-31T12:16"), lunch, here), "chosen after the meal");
    same(false, ReminderRules.shows(lunch, meal, at("2026-12-31T11:40"), lunch, here), "chosen before the meal");
    // The clock was moved back after logging.
    same(true, ReminderRules.shows(lunch, at("2026-12-31T18:00"), 0, lunch, here), "meal in the future");

    // Clocks change on these days. The reminder keeps its time on the clock.
    zone = "Europe/London";
    due(8, 0, "2026-03-28T09:00", "2026-03-29T08:00");
    due(8, 0, "2026-10-24T09:00", "2026-10-25T08:00");
    // 1:30 does not exist here, so it moves on to 2:30.
    due(1, 30, "2026-03-28T09:00", "2026-03-29T02:30");
    System.out.println("Reminder rules checked.");
  }
}
