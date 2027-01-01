# Choosing light or dark mode

Added in 0.32.0 (Build 45).

**What it does.** Settings has an Appearance choice of Light, Dark or System. System is the default and follows the phone, as earlier builds did. A choice changes every screen at once and stays after a restart.

**How it works.** React Native's `Appearance.setColorScheme` sets the mode for the app, so `themed` colours, system dialogs and the reminder clock all follow it. On Android, the small local module [plate-appearance](../../apps/mobile/modules/plate-appearance) sets the saved choice when the app's process starts. That is before the first window exists, so the page, the navigation bar and the window behind them open in the right mode. Android keeps it for every later window.

**Why `expo-system-ui` was removed.** It returned Android to the phone's mode each time a window was created. An emulator check of the first version showed the choice lost that way after returning to the app. Nothing else in the app used it. Don't add it back: `expo prebuild` may suggest it because of `userInterfaceStyle`, but the Android theme follows the phone without it.

| Part                               | What it follows                                 |
| ---------------------------------- | ----------------------------------------------- |
| Screens, dialogs and the clock     | The choice                                      |
| Status bar                         | Always light icons, because the header is green |
| Android navigation bar             | The choice                                      |
| Opening screen, shown by the phone | The same in both modes, as before               |
| Notifications                      | The phone, because Android draws them           |

**New dependency.** React Native sets the navigation bar icons only when the window opens. `expo-navigation-bar`, from the same Expo release, changes them when the mode changes in an open app. Its documentation warns that the Android 15 emulator may ignore that change. It adds no permission.

## Storage and compatibility

The choice is one word in `appearance.txt` in the app's private files. It belongs to the phone, so it is the same in every account and can be read before a diary opens. Backups, sync and erasing the diary leave it alone. An unreadable file means System. Build 44 ignores the file, and there is no schema change.
