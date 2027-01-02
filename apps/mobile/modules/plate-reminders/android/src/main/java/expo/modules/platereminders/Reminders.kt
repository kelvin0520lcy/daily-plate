package expo.modules.platereminders

import android.app.Activity
import android.app.ActivityOptions
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.format.DateFormat
import android.widget.Toast
import android.window.SplashScreen
import androidx.annotation.RequiresApi
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private const val NAME = "expo.modules.platereminders."
private const val REMIND = NAME + "REMIND"
private const val WAIT = NAME + "WAIT"
private const val ASK = NAME + "ASK"
private const val KEEP = NAME + "KEEP"
private const val SKIP = NAME + "SKIP"
private const val CHANNEL = "meal-times"
// Builds 41 to 43. Android never lets an app make a channel louder, so there is a new one.
private const val QUIET_CHANNEL = "meals"
// Builds 41 to 47 showed every meal under this number.
private const val MEAL = 1
private const val QUESTION = 2
private const val FIXED = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
private val MEALS = listOf("breakfast", "lunch", "dinner")

/** Reminder times and alarms. They stay on this phone and hold nothing from the diary but a time. */
internal class Reminders(private val context: Context) {
  companion object {
    /** Tells an open app that a notification changed the plan. */
    var onChange: (() -> Unit)? = null
  }

  private val store = context.getSharedPreferences("plate-reminders", Context.MODE_PRIVATE)
  private val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
  private val shade = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  init {
    // Builds 41 and 42 kept one postponed reminder for all meals.
    store.getString("waiting", null)?.let {
      store.edit().putLong("wait-$it", store.getLong("due", 0)).remove("waiting").remove("due").apply()
      alarms.cancel(own("waited", REMIND) {})
    }
    // One from before an update would stay, because nothing else uses its number now.
    shade.cancel(MEAL)
    // So that the phone's settings show it before the first reminder.
    if (Build.VERSION.SDK_INT >= 26) channel
  }

  /**
   * The channel to use. Someone who turned the quiet one off keeps it, and gets the louder one
   * after turning it on again. A channel that starts out off would only come back silent.
   */
  @get:RequiresApi(26)
  private val channel: String
    get() {
      val quiet = shade.getNotificationChannel(QUIET_CHANNEL)
      if (quiet?.importance == NotificationManager.IMPORTANCE_NONE) return QUIET_CHANNEL
      if (shade.getNotificationChannel(CHANNEL) == null) {
        // Vibrates and appears over other apps, because the quiet one was easy to miss.
        shade.createNotificationChannel(
          NotificationChannel(CHANNEL, "Meal reminders", NotificationManager.IMPORTANCE_HIGH).apply {
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 400, 200, 400)
          },
        )
      }
      if (quiet != null) shade.deleteNotificationChannel(QUIET_CHANNEL)
      return CHANNEL
    }

  /**
   * Written by the app: the usual times, the days that differ and when to ask, as
   * {"usual":{"lunch":{"on":true,"minute":750,"set":1798690000000}},"days":{"2026-12-31":{}},
   * "ask":{"when":"evening","minute":1260},"before":{"minutes":10,"set":1798690000000}}.
   */
  var schedule: String?
    get() = store.getString("schedule", null)
    set(value) {
      val today = date(0)
      val asked = store.getString("asked", null)
      val before = MEALS.associateWith { chosen(it, today) }
      val question = asked?.let(::minutes)
      val edit = store.edit().putString("schedule", value)
      edit.apply()
      for (meal in MEALS) {
        if (chosen(meal, today) == before[meal]) continue
        // A new plan for a meal replaces its postponed reminder, and the one on screen.
        edit.remove("wait-$meal").apply()
        shade.cancel(idOf(meal))
      }
      // A question on screen must not list old times, or ask about a day that has been planned.
      if (asked != null && (planned(asked) || minutes(asked) != question || asks() == null)) {
        shade.cancel(QUESTION)
      }
      setAlarms()
    }

  private fun read() = try {
    JSONObject(schedule ?: "{}")
  } catch (_: Exception) {
    JSONObject()
  }

  private fun date(offset: Int, from: Long = System.currentTimeMillis()): String {
    val at = Calendar.getInstance().apply {
      timeInMillis = from
      add(Calendar.DAY_OF_MONTH, offset)
    }
    return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(at.time)
  }

  /** A day of its own replaces the usual times. */
  private fun plan(date: String): JSONObject? {
    val all = read()
    return all.optJSONObject("days")?.optJSONObject(date) ?: all.optJSONObject("usual")
  }

  private fun planned(date: String) = read().optJSONObject("days")?.has(date) == true

  /** What the person chose for a meal, to tell when it changes. */
  private fun chosen(meal: String, date: String) = plan(date)?.optJSONObject(meal)?.let {
    listOf(it.optBoolean("on"), it.optInt("minute"), it.optLong("set"))
  }

  /** The meals to ask about on a date. */
  private fun minutes(date: String): Map<String, Int> {
    val plan = plan(date)
    return MEALS.mapNotNull { meal ->
      plan?.optJSONObject(meal)?.takeIf { it.optBoolean("on") }?.optInt("minute", -1)
        ?.takeIf { it in 0 until 24 * 60 }?.let { meal to it }
    }.toMap()
  }

  /** Sets every alarm again. Safe to repeat. */
  fun setAlarms() {
    val now = System.currentTimeMillis()
    val zone = TimeZone.getDefault()
    for (meal in MEALS) {
      // Only today and tomorrow can differ, so the day after shows the usual times.
      val dues = (0..2).mapNotNull { dueOn(meal, it, now) }.toLongArray()
      set(meal, REMIND, meal, missed(meal, now) { dueOn(meal, 0, it) } ?: ReminderRules.next(dues, now))
      set("wait-$meal", REMIND, meal, store.getLong("wait-$meal", 0))
    }
    val at = if (asks() == null) -1 else read().optJSONObject("ask")!!.optInt("minute", -1)
    val asks = if (at < 0) longArrayOf() else LongArray(2) { ReminderRules.at(it, at, now, zone) }
    set("ask", ASK, "", missed("ask", now) { if (at < 0) null else ReminderRules.at(0, at, it, zone) }
      ?: ReminderRules.next(asks, now))
  }

  /** When to remind of a meal, a number of days from a moment, or null when it is off. */
  private fun dueOn(meal: String, day: Int, from: Long): Long? {
    val date = date(day, from)
    val minute = minutes(date)[meal] ?: return null
    val before = read().optJSONObject("before")
    val set = plan(date)?.optJSONObject(meal)?.optLong("set") ?: 0
    // Only a new time for the meal asks for another one. A change to "before" does not.
    val came = store.getLong("came-$meal", 0)
    if (came > set && date(0, came) == date) return null
    val chosen = maxOf(set, before?.optLong("set") ?: 0)
    return ReminderRules.due(day, minute, before?.optInt("minutes") ?: 0, chosen, from, TimeZone.getDefault())
  }

  /**
   * An alarm that was set but has not gone off, such as while the phone was off. It still
   * counts if the plan has that time. Setting it again makes it go off at once.
   */
  private fun missed(name: String, now: Long, planned: (Long) -> Long?): Long? {
    val due = store.getLong("due-$name", 0)
    return due.takeIf { ReminderRules.missed(due, now) && planned(due) == due }
  }

  /** How many days ahead the question is about, or null when it is off. */
  private fun asks() = when (read().optJSONObject("ask")?.optString("when")) {
    "evening" -> 1
    "morning" -> 0
    else -> null
  }

  private fun set(name: String, action: String, meal: String, due: Long) {
    val alarm = own(name, action) { putExtra("meal", meal).putExtra("due", due).putExtra("name", name) }
    store.edit().putLong("due-$name", due).apply()
    if (due == 0L) alarms.cancel(alarm)
    // Only Android 12 lets people take this back. Then it may come some minutes late.
    else if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
      alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, alarm)
    } else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, alarm)
  }

  // The address tells the pending intents apart. Extras alone would not.
  private fun own(name: String, action: String, fill: Intent.() -> Unit) = PendingIntent.getBroadcast(
    context, 0,
    Intent(context, ReminderReceiver::class.java).setAction(action)
      .setData(Uri.parse("plate-reminder:$name"))
      // Otherwise Android may start a closed app slowly, behind other work.
      .addFlags(Intent.FLAG_RECEIVER_FOREGROUND).apply(fill),
    FIXED,
  )

  /** Whether an alarm is still the one that was set last. One that was replaced is ignored. */
  private fun current(name: String, due: Long) = due > 0 && store.getLong("due-$name", 0) == due

  fun remind(name: String, meal: String, due: Long) {
    if (!current(name, due)) return
    // Only this alarm is over. Another meal may still be waiting. "wait-lunch" is its own name.
    val edit = store.edit().remove("due-$name").remove(name)
    if (name == meal) edit.putLong("came-$meal", due)
    edit.apply()
    setAlarms()
    onChange?.invoke()
    if (!allowed()) return
    val now = System.currentTimeMillis()
    val day = date(0, due)
    val chosen = plan(day)?.optJSONObject(meal)?.optLong("set") ?: 0
    val recorded = if (store.getString("day", null) == day) store.getLong("recorded-$meal", 0) else 0
    if (ReminderRules.shows(due, recorded, chosen, now, TimeZone.getDefault())) {
      showMeal(meal, day, now, name != meal)
    }
  }

  /** Reminds again today at exactly this minute. Unlike a meal time, it never comes earlier. */
  fun postpone(meal: String, minute: Int) {
    val now = System.currentTimeMillis()
    again(meal, ReminderRules.at(0, minute, now, TimeZone.getDefault()))
  }

  private fun again(meal: String, due: Long) {
    shade.cancel(idOf(meal))
    store.edit().putLong("wait-$meal", due).apply()
    setAlarms()
    onChange?.invoke()
  }

  fun wait(meal: String, minutes: Int, day: String?) {
    if (isOld(day)) return shade.cancel(idOf(meal))
    val due = ReminderRules.after(minutes, System.currentTimeMillis())
    again(meal, due)
    // The notification is gone, so this is the only answer outside the app.
    val text = named(meal) + " again at " + clock(minuteOf(due))
    Toast.makeText(context, text, Toast.LENGTH_LONG).show()
  }

  /** Postponed reminders, each as its meal and minute of the day. */
  fun waiting(): List<Map<String, Any>> = MEALS.mapNotNull { meal ->
    val due = store.getLong("wait-$meal", 0)
    if (due == 0L) return@mapNotNull null
    mapOf("meal" to meal, "minute" to minuteOf(due))
  }

  /** When each meal's own reminder last came. */
  fun came(): Map<String, Double> = MEALS.associateWith { store.getLong("came-$it", 0).toDouble() }

  /** When a reminder of each meal was last shown. One that came but stayed quiet doesn't count. */
  fun sent(): Map<String, Double> = MEALS.associateWith { store.getLong("sent-$it", 0).toDouble() }

  private fun minuteOf(moment: Long): Int {
    val at = Calendar.getInstance().apply { timeInMillis = moment }
    return at.get(Calendar.HOUR_OF_DAY) * 60 + at.get(Calendar.MINUTE)
  }

  private fun named(meal: String) = meal.replaceFirstChar(Char::uppercase)

  /** Asks about the coming day, unless that day has been planned already. */
  fun ask(due: Long) {
    if (!current("ask", due)) return
    store.edit().remove("due-ask").apply()
    setAlarms()
    val now = System.currentTimeMillis()
    val ahead = asks() ?: return
    val day = date(ahead, due)
    if (planned(day) || !allowed()) return
    // After midnight "tomorrow" would be another day.
    if (!ReminderRules.missed(due, now) || !ReminderRules.sameDay(due, now, TimeZone.getDefault())) return
    val all = minutes(day)
    // A question about today that comes late leaves out what has passed.
    val times = if (ahead == 1) all
    else all.filterValues { ReminderRules.at(0, it, now, TimeZone.getDefault()) > now }
    if (times.isEmpty() && all.isNotEmpty()) return
    val name = if (ahead == 1) "tomorrow" else "today"
    val text = if (times.isEmpty()) "Tap to choose your reminders."
    else times.entries.joinToString(", ") {
      named(it.key) + " " + clock(it.value)
    } + ". Tap to change."
    val builder = notification()
      .setContentTitle("When will you eat $name?")
      .setContentText(text)
      // Three times don't fit on one line.
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setContentIntent(open(QUESTION, day))
    if (times.isNotEmpty()) {
      builder.addAction(button("Same as usual", own("keep", KEEP) {}))
      builder.addAction(button("None $name", own("skip", SKIP) { putExtra("day", day) }))
    }
    store.edit().putString("asked", day).apply()
    shade.notify(QUESTION, builder.build())
  }

  fun keep() = shade.cancel(QUESTION)

  fun skip(day: String) {
    shade.cancel(QUESTION)
    if (day < date(0)) return
    val all = read()
    val usual = all.optJSONObject("usual") ?: return
    val off = JSONObject(usual.toString())
    for (meal in MEALS) off.optJSONObject(meal)?.put("on", false)
    val days = all.optJSONObject("days") ?: JSONObject().also { all.put("days", it) }
    days.put(day, off)
    schedule = all.toString()
    onChange?.invoke()
  }

  /**
   * The app reports when breakfast, lunch and dinner of a day were recorded. Returns when each
   * became known here, so that the app's screens decide with the same times.
   */
  fun recorded(day: String, times: Map<String, Double>): Map<String, Double> {
    val now = System.currentTimeMillis()
    val same = store.getString("day", null) == day
    val edit = store.edit().putString("day", day)
    val known = MEALS.associateWith { meal ->
      val before = if (same) store.getLong("recorded-$meal", 0) else 0
      val learned = ReminderRules.learned(times[meal]?.toLong() ?: 0, before, now)
      edit.putLong("recorded-$meal", learned)
      // Opening the app reports the same meals again, which says nothing about a newer reminder.
      if (learned > before) shade.cancel(idOf(meal))
      learned.toDouble()
    }
    edit.apply()
    return known
  }

  /** A button from yesterday must not act on today's meal. Notifications go at midnight from Android 8. */
  private fun isOld(day: String?) = day != null && day != date(0)

  /** Remembers what a tap asked for until the diary is open. */
  fun tapped(page: String, shown: Int, day: String?) {
    if (isOld(day)) return shade.cancel(shown)
    store.edit().putString("page", page).putInt("tapped-id", shown)
      .putLong("tapped", System.currentTimeMillis()).commit()
  }

  /**
   * Takes the tapped notification away, once the app has opened what it asked for. Until then it
   * stays, because the app may be busy with another meal.
   */
  fun clearTap() = shade.cancel(store.getInt("tapped-id", 0))

  /** What was tapped, once. A tap from long ago, when the diary failed to open, is dropped. */
  fun take(): String? {
    val page = store.getString("page", null) ?: return null
    store.edit().remove("page").apply()
    val age = System.currentTimeMillis() - store.getLong("tapped", 0)
    return page.takeIf { age in 0 until 10 * ReminderRules.MINUTE }
  }

  fun allowed(): Boolean {
    if (!shade.areNotificationsEnabled()) return false
    if (Build.VERSION.SDK_INT < 26) return true
    val channel = shade.getNotificationChannel(channel) ?: return true
    return channel.importance != NotificationManager.IMPORTANCE_NONE
  }

  /** This app's own notification settings, where Android has such a page. */
  fun settings(): Intent {
    val page = if (Build.VERSION.SDK_INT >= 26) {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
        .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))
    }
    return page.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
  }

  fun clock(minute: Int): String {
    val at = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, minute / 60)
      set(Calendar.MINUTE, minute % 60)
    }
    // Keeps "pm" on the same line as its time.
    return DateFormat.getTimeFormat(context).format(Date(at.timeInMillis)).replace(' ', '\u00A0')
  }

  /** Each meal has its own notification, so that dinner never takes the buttons of a late lunch. */
  private fun idOf(meal: String) = 3 + MEALS.indexOf(meal)

  /** Android shows three buttons at most. One that was postponed is for someone about to eat, or done. */
  private fun showMeal(meal: String, day: String, now: Long, postponed: Boolean) {
    val minute = minutes(day)[meal] ?: -1
    val early = ReminderRules.at(0, minute, now, TimeZone.getDefault()) > now
    val id = idOf(meal)
    // Android cuts long buttons, also when the notification is open.
    val look = context.resources.configuration
    val roomy = ReminderRules.roomy(look.fontScale, look.smallestScreenWidthDp)
    val builder = notification()
      .setContentTitle(
        when {
          postponed -> "Eating $meal now?"
          early -> named(meal) + " at " + clock(minute)
          else -> "Log $meal?"
        },
      )
      .setContentText(
        when {
          postponed -> "Take a photo, or add it from memory."
          early -> "Tap to add it, or ask again later."
          else -> "Tap to add it. Not eaten yet? Ask again later."
        },
      )
      .setContentIntent(open(id, meal, day))
    if (postponed) {
      builder.addAction(button(if (roomy) "Take a photo" else "Photo", open(id, "photo/$meal", day)))
      builder.addAction(button(if (roomy) "Already ate" else "Eaten", open(id, "ate/$meal", day)))
    }
    for (minutes in if (postponed) listOf(10) else listOf(10, 30)) {
      if (!ReminderRules.canWait(minutes, now, TimeZone.getDefault())) continue
      builder.addAction(
        button(if (roomy) "In $minutes min" else "$minutes min", own("$meal-$minutes", WAIT) {
          putExtra("meal", meal).putExtra("minutes", minutes).putExtra("day", day)
        }),
      )
    }
    if (!postponed) builder.addAction(button(if (roomy) "Pick a time" else "Other", open(id, date(0, now) + "/" + meal)))
    store.edit().putLong("sent-$meal", now).apply()
    shade.notify(id, builder.build())
  }

  private fun notification(): Notification.Builder {
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      Notification.Builder(context, channel)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setDefaults(Notification.DEFAULT_ALL)
        .setPriority(Notification.PRIORITY_HIGH)
    }
    if (Build.VERSION.SDK_INT >= 26) {
      // Tomorrow it would be about the wrong day.
      val now = System.currentTimeMillis()
      builder.setTimeoutAfter(ReminderRules.at(1, 0, now, TimeZone.getDefault()) - now)
    }
    return builder.setSmallIcon(R.drawable.plate_reminder)
      .setColor(0xFF0C3B2E.toInt())
      .setCategory(Notification.CATEGORY_REMINDER)
  }

  private fun button(title: String, tap: PendingIntent) =
    Notification.Action.Builder(null as Icon?, title, tap).build()

  /** Opens the app to add a meal, by photo or from memory in "photo/lunch" and "ate/lunch", or on the plan of a date, such as "2026-12-31/lunch" to move one. */
  private fun open(shown: Int, page: String, day: String? = null) = PendingIntent.getActivity(
    context, 0,
    Intent(context, TapActivity::class.java).setData(Uri.parse("plate-reminder:$shown/$page"))
      .putExtra("page", page).putExtra("shown", shown).putExtra("day", day)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    FIXED,
  )
}

/**
 * Notes a tap and opens the app. The tap can't travel with the app's own intent: when Android
 * has cleared the app from memory, Expo drops a new intent that comes before it has loaded.
 */
class TapActivity : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    intent.getStringExtra("page")?.let {
      Reminders(applicationContext).tapped(it, intent.getIntExtra("shown", MEAL), intent.getStringExtra("day"))
    }
    // Android shows an empty screen instead of the logo unless asked.
    val look = if (Build.VERSION.SDK_INT < 33) null
    else ActivityOptions.makeBasic()
      .setSplashScreenStyle(SplashScreen.SPLASH_SCREEN_STYLE_ICON).toBundle()
    packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it, look) }
    finish()
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val reminders = Reminders(context.applicationContext)
    val meal = intent.getStringExtra("meal") ?: ""
    val due = intent.getLongExtra("due", 0)
    when (intent.action) {
      REMIND -> reminders.remind(intent.getStringExtra("name") ?: meal, meal, due)
      WAIT -> reminders.wait(meal, intent.getIntExtra("minutes", 30), intent.getStringExtra("day"))
      ASK -> reminders.ask(due)
      KEEP -> reminders.keep()
      SKIP -> intent.getStringExtra("day")?.let { reminders.skip(it) }
      // After a restart, an update or a changed clock, alarms are gone or wrong.
      else -> reminders.setAlarms()
    }
  }
}
