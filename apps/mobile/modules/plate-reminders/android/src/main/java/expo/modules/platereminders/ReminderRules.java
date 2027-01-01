package expo.modules.platereminders;

import java.util.Calendar;
import java.util.TimeZone;

/** When a reminder is due and when it stays quiet. No Android here, so it can be tested anywhere. */
final class ReminderRules {
  static final long MINUTE = 60_000L;
  /** A meal logged this shortly before a reminder has already answered it. */
  static final long QUIET = 120 * MINUTE;
  /** After this long, for example with the phone off, a reminder is no longer useful. */
  static final long LATE = 90 * MINUTE;

  private ReminderRules() {}

  /** The moment when the clock shows this minute, a number of days from now. */
  static long at(int day, int minute, long now, TimeZone zone) {
    Calendar at = Calendar.getInstance(zone);
    at.setTimeInMillis(now);
    at.add(Calendar.DAY_OF_MONTH, day);
    // Set after the day, because the clocks can change in between.
    at.set(Calendar.HOUR_OF_DAY, minute / 60);
    at.set(Calendar.MINUTE, minute % 60);
    at.set(Calendar.SECOND, 0);
    at.set(Calendar.MILLISECOND, 0);
    return at.getTimeInMillis();
  }

  /** The first moment still to come, from one minute for each day from today. Negative is off. */
  static long next(int[] days, long now, TimeZone zone) {
    for (int day = 0; day < days.length; day++) {
      if (days[day] < 0) continue;
      long at = at(day, days[day], now, zone);
      if (at > now) return at;
    }
    return 0;
  }

  /** Whether an alarm should have gone off by now, for example with the phone off, and still helps. */
  static boolean missed(long due, long now) {
    return due > 0 && due <= now && now - due < LATE;
  }

  static boolean logged(long meal, long now) {
    return meal <= now && now - meal < QUIET;
  }

  /**
   * The two hours count from when a reminder was due, however late it comes. A meal from before
   * the time was chosen is no answer, because the person wanted this reminder after it.
   */
  static boolean shows(long due, long meal, long chosen, long now, TimeZone zone) {
    boolean answered = meal <= now && meal > due - QUIET && meal > chosen;
    return missed(due, now) && sameDay(due, now, zone) && !answered;
  }

  /** After midnight a meal would be logged for the wrong day. */
  static boolean sameDay(long due, long now, TimeZone zone) {
    return now < at(1, 0, due, zone);
  }

  /** A snooze past midnight would ask about yesterday's meal. */
  static boolean canWait(int minutes, long now, TimeZone zone) {
    return now + minutes * MINUTE < at(1, 0, now, zone);
  }
}
