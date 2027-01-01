# Breakfast, lunch, dinner and the rest

A meal can be breakfast, lunch, dinner, supper, a snack or other. Each day on Today lists breakfast, lunch and dinner even when they are empty, as **Not recorded**, and the other three only when something was logged. Progress colours its bars the same way.

**New meals.** The time of logging suggests the kind, and the suggestion is marked on the screen where the meal is saved. Saving it stores the kind. Tapping an empty breakfast, lunch or dinner opens **Add a meal** with that kind already chosen. A meal entered for another day gets no suggestion, because the clock says nothing about it.

| Logged from | Suggestion |
| --- | --- |
| 04:00 | Breakfast |
| 11:00 | Lunch |
| 15:00 | Snack |
| 17:00 | Dinner |
| 22:00 | Supper |

**Older meals.** They keep an empty `kind`. `kindOf` places them by the time they were logged, or under Other when that is unknown. Nothing is written to them until someone picks a kind in the meal. So an empty `kind` means "not known", and `other` means someone chose it, or agreed to it.

**Copies.** Logging a meal or favourite again suggests a kind from the time, not from the original.

## Compatibility

`kind` is an optional field in the meal record. Schema 13 changes no table, and stops older builds from opening a diary that may hold it. Backups from older builds restore as before. A backup that holds a kind needs this version or later.

Cloud sync needs the same version on every phone. An older build refuses a cloud copy with a kind in it, says it can't unlock the copy and to check the passphrase, and changes nothing on either side. Its own new meals wait on that phone until it is updated.
