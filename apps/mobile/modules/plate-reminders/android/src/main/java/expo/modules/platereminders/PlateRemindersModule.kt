package expo.modules.platereminders

import android.app.TimePickerDialog
import android.content.Intent
import android.text.format.DateFormat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PlateRemindersModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val reminders by lazy { Reminders(context.applicationContext) }
  /** A tap that arrived while the app was open. */
  private var tap: Intent? = null

  override fun definition() = ModuleDefinition {
    Name("PlateReminders")
    Events("onTap")

    // Forcing the app to stop drops its alarms, so opening it sets them again.
    OnCreate { if (appContext.reactContext != null) reminders.setAlarms() }
    OnNewIntent { intent ->
      if (intent.hasExtra(PAGE)) {
        tap = intent
        sendEvent("onTap")
      }
    }

    Function("read") { reminders.schedule }
    Function("save") { schedule: String -> reminders.schedule = schedule }
    Function("allowed") { reminders.allowed() }
    Function("logged") { at: Double -> reminders.logged(at.toLong()) }
    Function("waiting") { reminders.waiting() }
    Function("takeTap") {
      reminders.take(tap) ?: reminders.take(appContext.currentActivity?.intent)
    }
    Function("clock") { minute: Int -> reminders.clock(minute) }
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
