# Logging a meal from memory

A rough entry is better than a missing meal. **Add a meal → Forgot the photo?** and **Already ate** on a postponed reminder open the same page. It lists the dishes logged in the last six weeks, those usual for that meal first, and searches the same foods as **Search or type**. Nothing is sent anywhere.

**Portion.** One question asks for the size, and a second asks about the rice when a dish has plain rice as a separate food.

| Answer | Share of a normal portion |
| --- | --- |
| Small, Normal, Large | ¾, 1, 1¼ of everything |
| Rice: None, Half, All, Extra | 0, ½, 1, 1½ of the rice, on top of the size |

Normal is the typical serving of a dish from the catalogue, or the usual portion of a dish logged before. The meal keeps the normal portion it was measured from. So choosing Large twice, or leaving the rice once, never changes what Normal means next time. Editing the foods starts again from the edited amounts.

Foods people count, such as sushi, dumplings, satay, kuih and eggs, ask how many instead of how big. Up to 60 g a piece nothing is chosen at first, because one is rarely the whole portion. Larger ones, such as a burger, start at one. Fried rice, and dishes that are only known as one food, get no rice question.

**Likely range.** It runs from a quarter below the estimate to a quarter above. In the [weighed stall servings](../../eval/stalls.mjs) of four dishes, 29 of 32 weights were within a quarter of their dish's median. That covers weight only. Differences in recipe are not measured, so the range is a guide and not a promise. It is left out when a food has no calorie value.

**Copies.** Logging such a meal again keeps the mark and the range, because the portion still comes from a guess. An old photo is never copied into a meal from memory.

## Compatibility

`memory` is an optional mark in the meal record, with the foods of the normal portion. Schema 15 changes no table, and stops older builds from opening a diary that may hold it. Backups from older builds restore as before.

Build 46 refuses a backup or a synced copy that holds the mark and changes nothing. Its message asks to check the passphrase. Cloud sync needs the same version on every phone.
