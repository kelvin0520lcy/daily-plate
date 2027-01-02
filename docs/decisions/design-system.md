# New design

Accepted by the owner after sketches, on 30 December 2026. It restyles existing features only. The research behind it compares published reviews and guidelines of similar apps. No users have tested it yet, so preference remains a judgement.

**Changed for Build 40.** The owner compared two sketches, The table and The food diary, and on 31 December 2026 chose a mix of both. The table gives the layout. The diary gives the taped photos, stickers, handwriting and yellow notes. The sections below describe the app as it is with the mix.

## What changed

- **Numbers first, with a picture beside each.** Exact values stay in text. A plate, bar or split shows the same value next to it. A partial total never claims what is left. Its bar on Today fills with the known part, which is the least it can be.
- **Today** is a plate that fills towards the calorie goal, with the day's receipt tucked under it. The receipt keeps paid, estimated and missing prices apart and never adds two currencies. The small plates above it open the days of the week.
- **A new morning** offers up to three breakfasts eaten on at least two of the past days, until 11:00. Other empty days show the three ways to add a meal.
- **Add a meal** opens as a sheet with those three ways and the favourite used last.
- **Log again** shows the meal for a check, with its portion and last price, before anything is saved. Every food can still be changed from there.
- **Names on the photo.** Each scanned food has a slip of paper beside its dot with its name and grams. A slip never covers another dot or slip. If they do not all fit, the names stay without grams. If one still has no room, its number matches the table below. The slips can be hidden.
- **The total comes right under the photo.** A food opens for changes when its dot or its line in the table is tapped.
- **A yellow note asks about each food that was hard to see.** It never blocks saving. A food left out can be added back until the meal is saved.
- **Progress** shows one stacked bar a day. The colours tell morning, midday and evening by the time a meal was logged. A meal entered on another day counts as added later, because its time says nothing.
- **Three tabs and one Add button** sit in a bar at the bottom. Settings opens from the button on Today.
- **A failed scan asks first.** The app no longer switches to an offline guess on its own. The person tries again, estimates offline or types the meal in. Trying again may use another scan.
- **Dark mode** follows the phone, unless light or dark is [chosen in Settings](appearance.md).

## How it is built

Colours come from [theme.ts](../../apps/mobile/src/ui/theme.ts). `color` returns the value for the current mode each time it is read, so never store one outside a component. Wrap a static style sheet in `themed`. `brand` holds the header colours, which are the same in both modes.

Red Hat Display and Red Hat Text replace Fraunces and Barlow Condensed. Both are under the SIL Open Font License 1.1, ship with the app and add no request. Use the names in `font` and never `fontWeight`, because Android would thicken the letters again.

Gochi Hand is used for a few short headings, never for numbers or anything that must be read to act. Its licence text is in [docs/licences](../licences/Gochi-Hand-OFL.txt).

A meal without a photo gets a sticker. The drawings are our own, in [tools/stickers](../../tools/stickers), and `npm run postinstall` renders them to PNG beside the icons. [stickerFor.ts](../../apps/mobile/src/ui/stickerFor.ts) picks one by name. A dish without its own drawing gets a general one, never that of another dish.

Handwriting strokes, tape and stickers are hidden from screen readers.

The gram ruler is a plain sideways list under a fixed pointer, and the other motion uses React Native's own `Animated`. This avoids a gesture library. Motion stops when the phone asks for reduced motion. The ruler and the week chart keep a typed field or buttons that do the same.

No new permission, service, schema change or stored data. Saved photos keep their 224-pixel size, so they look soft when enlarged. A larger size would fill encrypted backups sooner and needs its own decision.

## Reverting

Restore the earlier `ui` folder, screens and font packages together. The diary and backups are not affected.
