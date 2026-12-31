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

  /** The next moment after now when the clock shows this minute of the day. */
  static long next(int minute, long now, TimeZone zone) {
    Calendar at = Calendar.getInstance(zone);
    at.setTimeInMillis(now);
    at.set(Calendar.HOUR_OF_DAY, minute / 60);
    at.set(Calendar.MINUTE, minute % 60);
    at.set(Calendar.SECOND, 0);
    at.set(Calendar.MILLISECOND, 0);
    if (at.getTimeInMillis() <= now) {
      at.add(Calendar.DAY_OF_MONTH, 1);
      // Adding a day can move the time when the clocks change that night.
      at.set(Calendar.HOUR_OF_DAY, minute / 60);
      at.set(Calendar.MINUTE, minute % 60);
    }
    return at.getTimeInMillis();
  }

  static boolean logged(long meal, long now) {
    return meal <= now && now - meal < QUIET;
  }

  static boolean shows(long due, long meal, long now) {
    return now - due < LATE && !logged(meal, now);
  }

  /** A snooze past midnight would ask about yesterday's meal. */
  static boolean canWait(int minutes, long now, TimeZone zone) {
    return now + minutes * MINUTE < next(0, now, zone);
  }
}
