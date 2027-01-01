# Calling people by name

Added in 0.31.0 (Build 44).

**What it does.** Profile asks "What should we call you?" first. The answer is optional and can be saved without any body details. It can be changed or emptied there, and deleting the profile deletes it too.

**Where the name appears.**

- Today shows "Good morning, Kelvin" above the date on the first visit of the day. Leaving Today or the app brings the usual header back.
- The plan of the day greets by name and asks "When will you eat today?". Without a name it keeps "When will I eat?".
- Settings and Profile show it above the body details.

It stays out of calorie and nutrient messages, saved meals and notifications, where it could read as criticism or show on a locked screen.

**Saving a name.** In Build 44 the first visit of the day was already greeted without a name, so someone who then saved one saw nothing until the next day. A saved name is now greeted on the next visit to Today.

**Time of day.** Morning starts at 5:00, afternoon at 12:00 and evening at 17:00. From 22:00 the greeting is "Hi, Kelvin". A visit before 5:00 counts as the day before, so it doesn't use up the morning greeting. Without a name, Today says "Good morning" and so on, and nothing late at night.

**Any name works.** Up to 30 characters in any script. It is never taken from the email address or the account's username. A long name wraps instead of being cut.

## Storage and compatibility

Schema 14 adds a single-row `person` table to the encrypted diary, with the name and the last day greeted. Each account has its own diary, so names stay apart. An older build can't open the upgraded diary.

Backups and cloud sync leave the name out. They refuse fields they don't know, so adding it would stop older builds from reading a backup or cloud copy, for something that takes a few seconds to type again. Restoring a file keeps the name on the phone. Erasing the diary removes it.
