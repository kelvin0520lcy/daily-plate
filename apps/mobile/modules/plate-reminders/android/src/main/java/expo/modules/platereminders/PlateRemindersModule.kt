package expo.modules.platereminders

import android.app.TimePickerDialog
import android.text.format.DateFormat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PlateRemindersModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val reminders by lazy { Reminders(context.applicationContext) }

  override fun definition() = ModuleDefinition {
    Name("PlateReminders")
    Events("onTap", "onChange")

    // Forcing the app to stop drops its alarms, so opening it sets them again.
    OnCreate {
      if (appContext.reactContext != null) reminders.setAlarms()
      Reminders.onChange = { sendEvent("onChange") }
    }
    OnDestroy { Reminders.onChange = null }
    // A tap is noted just before the app comes to the front.
    OnActivityEntersForeground { sendEvent("onTap") }

    Function("read") { reminders.schedule }
    Function("save") { schedule: String -> reminders.schedule = schedule }
    Function("openSettings") { context.startActivity(reminders.settings()) }
    Function("allowed") { reminders.allowed() }
    Function("recorded") { day: String, times: Map<String, Double> ->
      reminders.recorded(day, times)
    }
    Function("waiting") { reminders.waiting() }
    Function("postpone") { meal: String, minute: Int -> reminders.postpone(meal, minute) }
    Function("came") { reminders.came() }
    Function("sent") { reminders.sent() }
    Function("takeTap") { reminders.take() }
    Function("clearTap") { reminders.clearTap() }
    Function("clock") { minute: Int -> reminders.clock(minute) }
    AsyncFunction("pickTime") { minute: Int, title: String, promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      var chosen: Int? = null
      TimePickerDialog(
        activity,
        R.style.PlateReminderTime,
        { _, hour, past -> chosen = hour * 60 + past },
        minute / 60, minute % 60,
        DateFormat.is24HourFormat(activity),
      ).apply {
        setTitle(title)
        setOnDismissListener { promise.resolve(chosen) }
        show()
      }
    }.runOnQueue(Queues.MAIN)
  }
}
