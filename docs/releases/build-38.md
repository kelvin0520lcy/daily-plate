# Daily Plate 0.26.1 (Android Build 38)

31 December 2026, private pilot. Follow the [installation steps](../../README.md#install-on-android).

## Before you update

Make an encrypted backup first. Meals can now carry a name that older versions don't know, so Build 37 can't open the diary afterwards. It also refuses a backup or a synced copy with such a meal.

If you sync more than one phone, update all of them before you sync again.

## What changed for users

- **Barcodes.** A packaged food you have logged once comes back with its label and last portion, including foods logged in earlier builds. You no longer have to save it as a favourite.
- **New barcodes** are looked up on [Open Food Facts](https://openfoodfacts.org). Anyone can edit its values, so check them against the pack. If it has no label, add it once by photo or by typing. The app sends the barcode number and nothing about you or your diary, but the service also sees your IP address.
- **Dish names.** A dish picked in food search, such as laksa, keeps its name and shows **recipe estimate**. You can change the name, and Meals finds the dish by its name or an ingredient. Meals logged before this version keep their old titles until you edit them.
- **Edit price** on a saved meal changes the price, currency and place without opening the foods.
- **Photo estimates** show the weight and price above **Confirm meal**. Tap either one to change it.
- **Today** says when you are already past a limit, even if some foods have missing values. The ring says whether it shows the day or one meal.
- **Progress** says how many days each average uses and leaves out today until it ends.
- **Small screens.** The tabs hide while you type, the goal buttons stay clear of them, and dish suggestions stay above the keyboard.
- **Goals.** Clearing today's goal no longer shows a goal that starts tomorrow.

The scan and sync services are unchanged.
