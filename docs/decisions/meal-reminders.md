# Meal reminders

Proposed for the build after 0.27 (Build 40). D05 and Q03.

**Problem.** A meal is easy to forget, and an unlogged lunch makes the whole day wrong. Meal times also move from day to day, so a fixed alarm alone turns into noise.

**What it does.** Settings has three reminders, for breakfast, lunch and dinner. All are off until someone turns one on, and only then does Android ask for permission. At that time the phone asks "Log lunch?". Tapping it opens **Add a meal**. **In 30 minutes** and **In 1 hour** move it for that day only.

**When it stays quiet.** A meal logged for today in the two hours before a reminder counts as its answer, and also clears one already on screen. The two hours are a guess, not a measurement. A late breakfast can quiet an early lunch. The alternative was to ask which meal each entry is, on every entry, which costs more than a missed reminder. A reminder that would come 90 minutes late or more, such as after the phone was off, is dropped.

**What was left out.** The proposal for this feature also had a morning planning prompt, named presets, quiet hours, copying yesterday, a reminder row on Today and a link from each meal to a slot. Moving one reminder when it appears covers most changed days without any planning. Look at this again if the two choices are not enough in daily use.

**Privacy.** The times, the moment of today's last meal and the current snooze are in the app's private preferences, outside the encrypted diary, because the reminder has to work while the diary is closed. No food, amount, price or account name is stored there or shown, so a locked screen shows only which meal is asked about. Reminders belong to the phone. They are in no backup or sync, stay the same when accounts change, and are turned off when the diary is erased.

**Android.** [plate-reminders](../../apps/mobile/modules/plate-reminders) sets one inexact alarm per meal with `setAndAllowWhileIdle`. Android [can deliver these late](https://developer.android.com/develop/background-work/services/alarms) to save battery, and the screen says so. Exact alarms need a permission meant for clocks and calendars. The alarms are set again after a restart, an update, a clock or time zone change, and each time the app opens. Every meal shares one notification, so missed ones never pile up. `expo-notifications` was not used because it brings Firebase messaging along and has to start the app to move a reminder.

New permissions: `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED`. No server, no network use and no schema change. `sh tools/test-reminders.sh` checks the timing rules without a phone. iPhones have no adapter yet, so Settings hides reminders there.

**Reverting.** Remove the module, the `reminders` feature and its adapter. The diary is not affected.
