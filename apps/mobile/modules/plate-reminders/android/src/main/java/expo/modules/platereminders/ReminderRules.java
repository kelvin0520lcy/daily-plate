package expo.modules.platereminders;

import java.util.Calendar;
import java.util.TimeZone;

/** When a reminder is due and when it stays quiet. No Android here, so it can be tested anywhere. */
final class ReminderRules {
  static final long MINUTE = 60_000L;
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

  /**
   * When to remind of a meal, some minutes before it but on the same day. If the time was chosen
   * after that moment, such as lunch in five minutes, the reminder comes with the meal.
   */
  static long due(int day, int minute, int before, long chosen, long now, TimeZone zone) {
    long early = at(day, Math.max(0, minute - before), now, zone);
    return chosen > early ? at(day, minute, now, zone) : early;
  }

  /** The first of these moments still to come, or 0. */
  static long next(long[] dues, long now) {
    for (long due : dues) if (due > now) return due;
    return 0;
  }

  /** Whether an alarm should have gone off by now, for example with the phone off, and still helps. */
  static boolean missed(long due, long now) {
    return due > 0 && due <= now && now - due < LATE;
  }

  /**
   * Once the meal is recorded, its reminder has been answered. One recorded before the time was
   * chosen is no answer, because the person wanted this reminder after it. 0 is not recorded.
   */
  static boolean shows(long due, long recorded, long chosen, long now, TimeZone zone) {
    return missed(due, now) && sameDay(due, now, zone) && recorded <= chosen;
  }

  /**
   * When the phone learned that a meal is recorded, or 0. A snack from this morning can become
   * lunch at noon, and that answers a reminder that was set in between.
   */
  static long learned(long recorded, long before, long now) {
    if (recorded == 0) return 0;
    return Math.max(recorded, before == 0 ? now : before);
  }

  /** Whether the full words fit on three buttons. At 360 dp they do at normal text size, and not at 115%. */
  static boolean roomy(float text, int width) {
    return width >= 360 * text;
  }

  /** After midnight a meal would be logged for the wrong day. */
  static boolean sameDay(long due, long now, TimeZone zone) {
    return now < at(1, 0, due, zone);
  }

  /** When a snooze ends. Without the seconds, so that it comes at the minute the app shows. */
  static long after(int minutes, long now) {
    return now - now % MINUTE + minutes * MINUTE;
  }

  /** A snooze past midnight would ask about yesterday's meal. */
  static boolean canWait(int minutes, long now, TimeZone zone) {
    return now + minutes * MINUTE < at(1, 0, now, zone);
  }
}
