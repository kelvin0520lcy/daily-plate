# New design

Accepted by the owner after sketches, on 30 December 2026. It restyles existing features only. The research behind it compares published reviews and guidelines of similar apps. No users have tested it yet, so preference remains a judgement.

## What changed

- **Numbers first, with a picture beside each.** Exact values stay in text. A ring, bar or split shows the same value next to it. A partial total never claims what is left. Its bar on Today fills with the known part, which is the least it can be.
- **Three tabs and one Add button.** Today, Meals and Progress float above the page. Add opens photo, packaged food and typing. Settings opens from the button on Today.
- **Names on the photo.** Each scanned food has a short name beside its dot. A name never covers another dot or name. If one has no room, its number still matches the strip of foods under the photo. The names can be hidden.
- **One place to edit a food.** The photo, the strip and the table all select the same food. Its weight, ruler, name and dot are changed under the photo.
- **A failed scan asks first.** The app no longer switches to an offline guess on its own. The person tries again, estimates offline or types the meal in. Trying again may use another scan.
- **Dark mode** follows the phone.

## How it is built

Colours come from [theme.ts](../../apps/mobile/src/ui/theme.ts). `color` returns the value for the current mode each time it is read, so never store one outside a component. Wrap a static style sheet in `themed`. `brand` holds the header colours, which are the same in both modes.

Red Hat Display and Red Hat Text replace Fraunces and Barlow Condensed. Both are under the SIL Open Font License 1.1, ship with the app and add no request. Use the names in `font` and never `fontWeight`, because Android would thicken the letters again.

The gram ruler is a plain sideways list under a fixed pointer, and the other motion uses React Native's own `Animated`. This avoids a gesture library. Motion stops when the phone asks for reduced motion. The ruler and the week chart keep a typed field or buttons that do the same.

No new permission, service, schema change or stored data. Saved photos keep their 224-pixel size, so they look soft when enlarged. A larger size would fill encrypted backups sooner and needs its own decision.

## Reverting

Restore the earlier `ui` folder, screens and font packages together. The diary and backups are not affected.
