# Daily Plate 0.30.0 (Android Build 43)

1 January 2027, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. It leaves out an unfinished meal and your reminder times. The diary format, backups and sync are the same as in Build 42. If you come from Build 41 or older, read its [notes on syncing](build-42.md#before-you-update) too.

## What changed for users

Most of these come from an outside review of Build 41.

- **Postponed reminders.** Each meal keeps its own. A postponed lunch still comes when dinner's reminder is due first, and the day's plan shows it as **Postponed**.
- **Pick a time.** It opens the clock for that meal at once.
- **Old reminders go away.** One left on screen disappears at midnight, or when you turn that meal off or change its time. **Notifications are off** now leads to Daily Plate's own notification settings.
- **Food search.** The food itself comes first, so "banana" gives Banana before Pisang goreng. Two entries with the same name say what differs.
- **Prices.** The receipt says **Estimated** instead of **About**. If any price is an estimate, going over the budget reads "About RM 0.20 over".
- **Edit price.** **Save price** and **Cancel** stay above the keyboard.
- **Today.** Carbs show once, and meals with the same name show their weight.
- **Clearer numbers.** A recipe lists the nutrients for your portion first. Percentages are rounded, but a goal you haven't met never shows 100%. Deleting a meal shows its weight and calories first.

## Verification

Not checked on Android yet.

Known faults:

- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
