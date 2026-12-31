package expo.modules.platereminders

import android.app.TimePickerDialog
import android.text.format.DateFormat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Calendar

class PlateRemindersModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val reminders by lazy { Reminders(context.applicationContext) }
  /** A tap that arrived while the app was open. */
  private var tap = 0L

  override fun definition() = ModuleDefinition {
    Name("PlateReminders")
    Events("onTap")

    // Forcing the app to stop drops its alarms, so opening it sets them again.
    OnCreate { if (appContext.reactContext != null) reminders.schedule() }
    OnNewIntent { intent ->
      intent.getLongExtra(TAP, 0).takeIf { it > 0 }?.let {
        tap = it
        sendEvent("onTap")
      }
    }

    Function("read") { reminders.plan }
    Function("save") { plan: String -> reminders.plan = plan }
    Function("allowed") { reminders.allowed() }
    Function("logged") { at: Double -> reminders.logged(at.toLong()) }
    Function("takeTap") {
      val opened = appContext.currentActivity?.intent?.getLongExtra(TAP, 0) ?: 0
      reminders.take(maxOf(tap, opened))
    }
    Function("clock") { minute: Int ->
      val at = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, minute / 60)
        set(Calendar.MINUTE, minute % 60)
      }
      DateFormat.getTimeFormat(context).format(at.time)
    }
    AsyncFunction("pickTime") { minute: Int, promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      var chosen: Int? = null
      TimePickerDialog(
        activity,
        { _, hour, past -> chosen = hour * 60 + past },
        minute / 60, minute % 60,
        DateFormat.is24HourFormat(activity),
      ).apply {
        setOnDismissListener { promise.resolve(chosen) }
        show()
      }
    }.runOnQueue(Queues.MAIN)
  }
}
