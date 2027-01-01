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
import android.window.SplashScreen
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
private const val CHANNEL = "meals"
// One notification for every meal, so that missed ones never pile up.
private const val MEAL = 1
private const val QUESTION = 2
private const val FIXED = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
private val MEALS = listOf("breakfast", "lunch", "dinner")

/** Reminder times and alarms. They stay on this phone and hold nothing from the diary but a time. */
internal class Reminders(private val context: Context) {
  private val store = context.getSharedPreferences("plate-reminders", Context.MODE_PRIVATE)
  private val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
  private val shade = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  init {
    // Builds 41 and 42 kept one postponed reminder for all meals.
    store.getString("waiting", null)?.let {
      store.edit().putLong("wait-$it", store.getLong("due", 0)).remove("waiting").remove("due").apply()
      alarms.cancel(own("waited", REMIND) {})
    }
  }

  /**
   * Written by the app: the usual times, the days that differ and when to ask, as
   * {"usual":{"lunch":{"on":true,"minute":750,"set":1798690000000}},"days":{"2026-12-31":{}},"ask":{"when":"evening","minute":1260}}.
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
        if (store.getString("shown", null) == meal) shade.cancel(MEAL)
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
    // Only today and tomorrow can differ, so the day after shows the usual times.
    val days = (0..2).map { minutes(date(it)) }
    for (meal in MEALS) {
      val next = ReminderRules.next(days.map { it[meal] ?: -1 }.toIntArray(), now, zone)
      set(meal, REMIND, meal, missed(meal, now) { minutes(date(0, it))[meal] } ?: next)
      set("wait-$meal", REMIND, meal, store.getLong("wait-$meal", 0))
    }
    val at = if (asks() == null) -1 else read().optJSONObject("ask")!!.optInt("minute", -1)
    set("ask", ASK, "", missed("ask", now) { at } ?: ReminderRules.next(intArrayOf(at, at), now, zone))
  }

  /**
   * An alarm that was set but has not gone off, such as while the phone was off. It still
   * counts if the plan has that time. Setting it again makes it go off at once.
   */
  private fun missed(name: String, now: Long, planned: (Long) -> Int?): Long? {
    val due = store.getLong("due-$name", 0)
    if (!ReminderRules.missed(due, now)) return null
    val at = Calendar.getInstance().apply { timeInMillis = due }
    val minute = at.get(Calendar.HOUR_OF_DAY) * 60 + at.get(Calendar.MINUTE)
    return due.takeIf { planned(due) == minute }
  }

  /** How many days ahead the question is about, or null when it is off. */
  private fun asks() = when (read().optJSONObject("ask")?.optString("when")) {
    "evening" -> 1
    "morning" -> 0
    else -> null
  }

  // Inexact on purpose: exact alarms need a permission meant for alarm clocks.
  private fun set(name: String, action: String, meal: String, due: Long) {
    val alarm = own(name, action) { putExtra("meal", meal).putExtra("due", due).putExtra("name", name) }
    store.edit().putLong("due-$name", due).apply()
    if (due == 0L) alarms.cancel(alarm)
    else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, alarm)
  }

  // The address tells the pending intents apart. Extras alone would not.
  private fun own(name: String, action: String, fill: Intent.() -> Unit) = PendingIntent.getBroadcast(
    context, 0,
    Intent(context, ReminderReceiver::class.java).setAction(action)
      .setData(Uri.parse("plate-reminder:$name")).apply(fill),
    FIXED,
  )

  /** Whether an alarm is still the one that was set last. One that was replaced is ignored. */
  private fun current(name: String, due: Long) = due > 0 && store.getLong("due-$name", 0) == due

  fun remind(name: String, meal: String, due: Long) {
    if (!current(name, due)) return
    // Only this alarm is over. Another meal may still be waiting. "wait-lunch" is its own name.
    store.edit().remove("due-$name").remove(name).apply()
    setAlarms()
    if (!allowed()) return
    val now = System.currentTimeMillis()
    val day = date(0, due)
    val chosen = plan(day)?.optJSONObject(meal)?.optLong("set") ?: 0
    val recorded = if (store.getString("day", null) == day) store.getLong("recorded-$meal", 0) else 0
    if (ReminderRules.shows(due, recorded, chosen, now, TimeZone.getDefault())) showMeal(meal, now)
  }

  fun wait(meal: String, minutes: Int) {
    shade.cancel(MEAL)
    store.edit()
      .putLong("wait-$meal", System.currentTimeMillis() + minutes * ReminderRules.MINUTE).apply()
    setAlarms()
  }

  /** Postponed reminders, each as its meal and minute of the day. */
  fun waiting(): List<Map<String, Any>> = MEALS.mapNotNull { meal ->
    val due = store.getLong("wait-$meal", 0)
    if (due == 0L) return@mapNotNull null
    val at = Calendar.getInstance().apply { timeInMillis = due }
    mapOf("meal" to meal, "minute" to at.get(Calendar.HOUR_OF_DAY) * 60 + at.get(Calendar.MINUTE))
  }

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
      it.key.replaceFirstChar(Char::uppercase) + " " + clock(it.value)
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
  }

  /** The app reports when breakfast, lunch and dinner of a day were recorded. */
  fun recorded(day: String, times: Map<String, Double>) {
    val shown = store.getString("shown", null)
    // Opening the app reports the same meals again, which says nothing about a newer reminder.
    val answered = (times[shown]?.toLong() ?: 0) > store.getLong("recorded-$shown", 0)
    val edit = store.edit().putString("day", day)
    for (meal in MEALS) edit.putLong("recorded-$meal", times[meal]?.toLong() ?: 0)
    edit.apply()
    if (answered) shade.cancel(MEAL)
  }

  /** Remembers what a tap asked for until the diary is open. */
  fun tapped(page: String, shown: Int) {
    // A button that opens the app leaves its notification behind.
    shade.cancel(shown)
    store.edit().putString("page", page).putLong("tapped", System.currentTimeMillis()).commit()
  }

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
    val channel = shade.getNotificationChannel(CHANNEL) ?: return true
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

  private fun showMeal(meal: String, now: Long) {
    val builder = notification()
      .setContentTitle("Log $meal?")
      .setContentText("Tap to add it. Not eaten yet? Ask again later.")
      .setContentIntent(open(MEAL, meal))
    for ((minutes, title) in listOf(30 to "In 30 min", 60 to "In 1 hour")) {
      if (!ReminderRules.canWait(minutes, now, TimeZone.getDefault())) continue
      builder.addAction(
        button(title, own("$minutes", WAIT) { putExtra("meal", meal).putExtra("minutes", minutes) }),
      )
    }
    builder.addAction(button("Pick a time", open(MEAL, date(0, now) + "/" + meal)))
    store.edit().putString("shown", meal).apply()
    shade.notify(MEAL, builder.build())
  }

  private fun notification(): Notification.Builder {
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      shade.createNotificationChannel(
        NotificationChannel(CHANNEL, "Meal reminders", NotificationManager.IMPORTANCE_DEFAULT),
      )
      Notification.Builder(context, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setDefaults(Notification.DEFAULT_ALL)
    }
    if (Build.VERSION.SDK_INT >= 26) {
      // Tomorrow it would be about the wrong day.
      val now = System.currentTimeMillis()
      builder.setTimeoutAfter(ReminderRules.at(1, 0, now, TimeZone.getDefault()) - now)
    }
    return builder.setSmallIcon(R.drawable.plate_reminder)
      .setColor(0xFF0C3B2E.toInt())
      .setCategory(Notification.CATEGORY_REMINDER)
      .setAutoCancel(true)
  }

  private fun button(title: String, tap: PendingIntent) =
    Notification.Action.Builder(null as Icon?, title, tap).build()

  /** Opens the app to add a meal, or on the plan of a date, such as "2026-12-31/lunch" to move one. */
  private fun open(shown: Int, page: String) = PendingIntent.getActivity(
    context, 0,
    Intent(context, TapActivity::class.java).setData(Uri.parse("plate-reminder:$shown/$page"))
      .putExtra("page", page).putExtra("shown", shown)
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
      Reminders(applicationContext).tapped(it, intent.getIntExtra("shown", MEAL))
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
      WAIT -> reminders.wait(meal, intent.getIntExtra("minutes", 30))
      ASK -> reminders.ask(due)
      KEEP -> reminders.keep()
      SKIP -> intent.getStringExtra("day")?.let { reminders.skip(it) }
      // After a restart, an update or a changed clock, alarms are gone or wrong.
      else -> reminders.setAlarms()
    }
  }
}
