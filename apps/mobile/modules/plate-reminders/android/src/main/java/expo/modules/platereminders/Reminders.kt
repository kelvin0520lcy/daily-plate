package expo.modules.platereminders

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
import org.json.JSONObject
import java.util.TimeZone

internal const val TAP = "daily-plate.reminder"
private const val REMIND = "expo.modules.platereminders.REMIND"
private const val WAIT = "expo.modules.platereminders.WAIT"
private const val CHANNEL = "meals"
// One notification for every meal, so that missed ones never pile up.
private const val SHOWN = 1
private val MEALS = listOf("breakfast", "lunch", "dinner")

/** Reminder times and alarms. They stay on this phone and hold nothing from the diary but a time. */
internal class Reminders(private val context: Context) {
  private val store = context.getSharedPreferences("plate-reminders", Context.MODE_PRIVATE)
  private val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
  private val shade = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  /** Written by the settings page as {"lunch":{"on":true,"minute":750}}. */
  var plan: String?
    get() = store.getString("plan", null)
    set(value) {
      store.edit().putString("plan", value).remove("waiting").apply()
      schedule()
      if (MEALS.none { minute(it) != null }) shade.cancel(SHOWN)
    }

  private fun minute(meal: String): Int? = try {
    JSONObject(plan ?: "{}").optJSONObject(meal)
      ?.takeIf { it.optBoolean("on") }
      ?.optInt("minute", -1)
      ?.takeIf { it in 0 until 24 * 60 }
  } catch (_: Exception) {
    null
  }

  /** Sets the next alarm of each meal again. Safe to repeat. */
  fun schedule() {
    val now = System.currentTimeMillis()
    for (meal in MEALS) {
      val minute = minute(meal)
      if (minute == null) alarms.cancel(alarm(meal, 0, false))
      else set(alarm(meal, ReminderRules.next(minute, now, TimeZone.getDefault()), false))
    }
    val due = store.getLong("due", 0)
    val waiting = store.getString("waiting", null)
    if (waiting == null) alarms.cancel(alarm("", 0, true))
    else set(alarm(waiting, due, true))
  }

  // Inexact on purpose: exact alarms need a permission meant for alarm clocks.
  private fun set(alarm: Pair<PendingIntent, Long>) =
    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.second, alarm.first)

  private fun AlarmManager.cancel(alarm: Pair<PendingIntent, Long>) = cancel(alarm.first)

  private fun alarm(meal: String, due: Long, waited: Boolean) = Pair(
    PendingIntent.getBroadcast(
      context, 0,
      own(REMIND, if (waited) "waited" else meal)
        .putExtra("meal", meal).putExtra("due", due).putExtra("waited", waited),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    ),
    due,
  )

  // The address tells the pending intents apart. Extras alone would not.
  private fun own(action: String, name: String) =
    Intent(context, ReminderReceiver::class.java).setAction(action)
      .setData(Uri.parse("plate-reminder:$name"))

  fun remind(meal: String, due: Long, waited: Boolean) {
    if (waited && store.getString("waiting", null) == null) return
    store.edit().remove("waiting").apply()
    schedule()
    val now = System.currentTimeMillis()
    if (minute(meal) == null || !allowed()) return
    if (ReminderRules.shows(due, store.getLong("meal", 0), now)) show(meal, now)
  }

  fun wait(meal: String, minutes: Int) {
    shade.cancel(SHOWN)
    store.edit().putString("waiting", meal)
      .putLong("due", System.currentTimeMillis() + minutes * ReminderRules.MINUTE).apply()
    schedule()
  }

  /** The app reports when the last meal of today was logged, or 0 without one. */
  fun logged(meal: Long) {
    store.edit().putLong("meal", meal).apply()
    if (ReminderRules.logged(meal, System.currentTimeMillis())) shade.cancel(SHOWN)
  }

  /** Whether this tap is new. Android can deliver an old one again after closing the app. */
  fun take(tap: Long): Boolean {
    if (tap <= store.getLong("tap", 0)) return false
    store.edit().putLong("tap", tap).apply()
    return true
  }

  fun allowed(): Boolean {
    if (!shade.areNotificationsEnabled()) return false
    if (Build.VERSION.SDK_INT < 26) return true
    val channel = shade.getNotificationChannel(CHANNEL) ?: return true
    return channel.importance != NotificationManager.IMPORTANCE_NONE
  }

  private fun show(meal: String, now: Long) {
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      shade.createNotificationChannel(
        NotificationChannel(CHANNEL, "Meal reminders", NotificationManager.IMPORTANCE_DEFAULT),
      )
      Notification.Builder(context, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setDefaults(Notification.DEFAULT_ALL)
    }
    builder.setSmallIcon(R.drawable.plate_reminder)
      .setColor(0xFF0C3B2E.toInt())
      .setContentTitle("Log $meal?")
      .setContentText("Tap to add what you ate.")
      .setCategory(Notification.CATEGORY_REMINDER)
      .setAutoCancel(true)
    open(now)?.let { builder.setContentIntent(it) }
    for ((minutes, title) in listOf(30 to "In 30 minutes", 60 to "In 1 hour")) {
      if (!ReminderRules.canWait(minutes, now, TimeZone.getDefault())) continue
      val later = PendingIntent.getBroadcast(
        context, 0,
        own(WAIT, "$minutes").putExtra("meal", meal).putExtra("minutes", minutes),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      builder.addAction(Notification.Action.Builder(null as Icon?, title, later).build())
    }
    shade.notify(SHOWN, builder.build())
  }

  private fun open(tap: Long): PendingIntent? {
    val main = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component
      ?: return null
    val intent = Intent().setComponent(main).putExtra(TAP, tap)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(
      context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val reminders = Reminders(context.applicationContext)
    val meal = intent.getStringExtra("meal")
    when (intent.action) {
      REMIND -> meal?.let {
        reminders.remind(it, intent.getLongExtra("due", 0), intent.getBooleanExtra("waited", false))
      }
      WAIT -> meal?.let { reminders.wait(it, intent.getIntExtra("minutes", 30)) }
      // After a restart, an update or a changed clock, alarms are gone or wrong.
      else -> reminders.schedule()
    }
  }
}
