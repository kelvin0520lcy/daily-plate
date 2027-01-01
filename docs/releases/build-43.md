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

The signed APK has the SHA-256 `c79d47233b046c3acf666c4b5941e77e846f353321e8da12237509c3b70f8ae6` and was built from commit `2225f09`. It has the same signer as Build 41. On an Android 15 emulator with made-up data, it installed straight over the signed Build 41 and kept meals, photos, an unfinished meal, goals, settings and reminder times. Older meals were sorted by meal, a Build 41 backup restored, and a lunch reminder came 109 seconds late.

The same contents, signed with a throwaway key, were checked more fully:

- Updating from Build 42 kept everything, and a lunch reminder postponed in Build 42 came once. A Build 42 backup restored, and Build 42 was refused over it.
- A postponed lunch came after dinner's reminder and after a restart, and stayed away once lunch was recorded or turned off. **Pick a time**, the evening and morning questions, clearing at midnight and the link to the notification settings worked.
- **Save price** and **Cancel** stayed above the keyboard at 360 × 640 dp, with text at 100% and 140%.
- Search order, estimated prices, going over the budget, meals with the same name and deleting a meal were right.
- On Android 17 with 16 KB pages, it installed over Build 42, logged a meal and showed a postponed reminder.

In those checks reminders came 18 to 98 seconds late.

Kelvin then installed the signed file on a phone. A reminder came there, more than 30 seconds late. Kelvin had been asked to try a photo, a live scan and a barcode too, and reported that everything except the reminder points below is fine. The report didn't list the results one by one.

Not tested: a fresh install, cloud sync and a phone left idle overnight. The Maestro flows were not run.

Known faults:

- On the phone, **In 30 min** on a reminder didn't change the time shown in the app.
- Reminders are easy to miss, because the phone doesn't vibrate for them.
- Searching "eggs" finds only scrambled egg, while "egg" also finds boiled and fried egg.
- The clock that **Pick a time** opens doesn't say which meal it is for.
- After a time zone change with the app open, Today kept the old date until the app was fully closed. This was seen once in Build 41.
- A hairline gap can show just above the torn edge of the receipt on Today.
