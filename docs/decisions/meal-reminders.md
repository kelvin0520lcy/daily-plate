# Meal reminders

Accepted by the owner for 0.28.0 (Build 41).

**Problem.** A meal is easy to forget, and an unlogged lunch makes the whole day wrong. Meal times also move from day to day, so a fixed alarm alone turns into noise.

**What it does.** Settings has usual times for breakfast, lunch and dinner. All are off until someone turns one on, and only then does Android ask for permission. At that time the phone asks "Log lunch?". Tapping it opens **Add a meal**.

**Days that differ.** Kelvin asked for this, because a fixed time comes too early or too late on many days.

- Today or tomorrow can have its own times. A change there never touches the usual times, and the day after goes back to them.
- The phone can ask "When will you eat tomorrow?" the evening before, or about today in the morning. **Same as usual** and **None tomorrow** answer without opening the app. No answer means the usual times. A day that already has its own times is not asked about. The question is off until chosen, and works without any usual times.
- Today shows the next reminder in one line that opens the plan. It is hidden for people who don't use reminders, and says so when Android blocks notifications.
- A reminder that comes before the meal has **In 30 min**, **In 1 hour** and **Pick a time**. A new time for today replaces a postponed one. Planning tomorrow does not.

**When it stays quiet.** A meal logged for today in the two hours before a reminder counts as its answer, and also clears one already on screen. Someone who ate early and forgot to log is still asked at the planned time. A time set or turned on after that meal still comes, because the person wanted it. Kelvin logged a meal, then set lunch twice to try it, and nothing came or said why. So Today and the plan of the day now say when a reminder is skipped. The two hours are a guess, not a measurement. A late breakfast can quiet an early lunch, and a lunch logged more than two hours early does not quiet its reminder. The alternative was to ask which meal each entry is, on every entry. A reminder that would come 90 minutes late or more, such as after the phone was off, is dropped, and so is one that would come after midnight. One that is less late still comes when the phone starts.

**What was left out.** The proposal for this feature also had named presets, quiet hours, copying yesterday and a link from each meal to a slot. Look at presets again if people keep entering the same second set of times.

**Privacy.** The times, the moment of today's last meal and a postponed reminder are in the app's private preferences, outside the encrypted diary, because the reminder has to work while the diary is closed. No food, amount, price or account name is stored there or shown, so a locked screen shows only which meal is asked about. The daily question also shows the planned times. Reminders belong to the phone. They are in no backup or sync, stay the same when accounts change, and are turned off when the diary is erased.

**Android.** [plate-reminders](../../apps/mobile/modules/plate-reminders) sets one inexact alarm per meal with `setAndAllowWhileIdle`. Android [can deliver these late](https://developer.android.com/develop/background-work/services/alarms) to save battery, and the screen says so. Exact alarms need a permission meant for clocks and calendars. The alarms are set again after a restart, an update, a clock or time zone change, and each time the app opens. Every meal shares one notification, so missed ones never pile up. A tap is noted by a small invisible activity that then opens the app. An intent sent straight to the app was lost when Android had cleared it from memory, because Expo ignores one that arrives before it has loaded. `expo-notifications` was not used because it brings Firebase messaging along and has to start the app to move a reminder.

New permissions: `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED`. No server, no network use and no schema change. `sh tools/test-reminders.sh` checks the timing rules without a phone. iPhones have no adapter yet, so Settings hides reminders there.

**Reverting.** Remove the module, the `reminders` feature and its adapter. The diary is not affected.
