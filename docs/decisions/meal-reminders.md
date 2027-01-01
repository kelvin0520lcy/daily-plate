# Meal reminders

Accepted by the owner for 0.28.0 (Build 41).

**Problem.** A meal is easy to forget, and an unlogged lunch makes the whole day wrong. Meal times also move from day to day, so a fixed alarm alone turns into noise.

**What it does.** Settings has usual times for breakfast, lunch and dinner. All are off until someone turns one on, and only then does Android ask for permission. At that time the phone asks "Log lunch?". Tapping it opens **Add a meal** with that meal chosen.

**Days that differ.** Kelvin asked for this, because a fixed time comes too early or too late on many days.

- Today or tomorrow can have its own times. A change there never touches the usual times, and the day after goes back to them.
- The phone can ask "When will you eat tomorrow?" the evening before, or about today in the morning. **Same as usual** and **None tomorrow** answer without opening the app. No answer means the usual times. A day that already has its own times is not asked about. The question is off until chosen, and works without any usual times.
- Today shows the next reminder in one line that opens the plan. It is hidden for people who don't use reminders, and says so when Android blocks notifications.
- **Meal reminders** has three tabs: Today, Tomorrow and Usual. Settings opens Today once reminders are used, and names today's times when they differ. A time that differs says what it usually is. In Build 43 Settings opened the usual times alone, so a postponed lunch seemed to change nothing. A button pressed on a notification now changes an open app at once.
- A reminder that comes before the meal has **In 30 min**, **In 1 hour** and **Pick a time**. **Pick a time** opens the clock for that meal. Each meal keeps its own postponed time, so dinner no longer erases a postponed lunch, as it did in Builds 41 and 42. The plan of the day shows the later time, and turning the meal off drops it. A new time for that meal today replaces it. Planning another meal or tomorrow does not.

**Before the meal.** Reminders come on time, or 10, 15 or 30 minutes before every meal. One setting covers all meals and days, because one for each meal would triple the choices. A time chosen too late for that, such as lunch in five minutes, reminds at the meal. The reminder never moves to the day before.

**When it stays quiet.** Once [that meal](meal-kinds.md) is recorded for today, its reminder stays away and one already on screen goes. A snack or another meal changes nothing. Meals saved without a kind count as the one they are listed under. A time set or turned on after the meal was recorded still comes, because the person wanted it. Build 41 had no kinds, so any meal in the two hours before a reminder silenced it. Kelvin logged a meal, then set lunch twice to try it, and nothing came or said why. The plan of the day now marks such a meal **Recorded**. A reminder that would come 90 minutes late or more, such as after the phone was off, is dropped, and so is one that would come after midnight. Notifications still on screen go at midnight, because their buttons would act on the wrong day. One that is less late still comes when the phone starts.

**What was left out.** The proposal for this feature also had named presets, quiet hours and copying yesterday. Look at presets again if people keep entering the same second set of times.

**Privacy.** The times, the moments when today's breakfast, lunch and dinner were recorded and a postponed reminder are in the app's private preferences, outside the encrypted diary, because the reminder has to work while the diary is closed. No food, amount, price or account name is stored there or shown, so a locked screen shows only which meal is asked about. The daily question also shows the planned times. Reminders belong to the phone. They are in no backup or sync, stay the same when accounts change, and are turned off when the diary is erased.

**Android.** [plate-reminders](../../apps/mobile/modules/plate-reminders) sets one exact alarm per meal with `setExactAndAllowWhileIdle`. Inexact ones were 18 to 109 seconds late in our checks, and [Android allows up to an hour](https://developer.android.com/develop/background-work/services/alarms). On Android 12 a person can take the permission away, and then the alarm is inexact again. Notifications vibrate and appear over other apps. Android never lets an app make an existing channel louder, so there is a new channel, and it stays off for anyone who had turned the old one off. A silent phone or Do Not Disturb still keeps them quiet. The alarms are set again after a restart, an update, a clock or time zone change, and each time the app opens. Every meal shares one notification, so missed ones never pile up. A tap is noted by a small invisible activity that then opens the app. An intent sent straight to the app was lost when Android had cleared it from memory, because Expo ignores one that arrives before it has loaded. `expo-notifications` was not used because it brings Firebase messaging along and has to start the app to move a reminder.

New permissions: `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` and, from Build 44, `USE_EXACT_ALARM` (`SCHEDULE_EXACT_ALARM` on Android 12). Android grants the last two without asking. Google Play accepts `USE_EXACT_ALARM` only from apps whose main purpose is alarms or a calendar, so a Play release would have to use `SCHEDULE_EXACT_ALARM` and ask people to allow it. No server, no network use and no schema change. `sh tools/test-reminders.sh` checks the timing rules without a phone. iPhones have no adapter yet, so Settings hides reminders there.

**Reverting.** Remove the module, the `reminders` feature and its adapter. The diary is not affected.
