import { File, Paths } from "expo-file-system";
import { Appearance as Mode } from "react-native";
import {
  type Appearance,
  type AppearanceSetting,
  appearances,
} from "../features/settings/model";

// On Android, modules/plate-appearance reads this file before the app opens.
const file = () => new File(Paths.document, "appearance.txt");
let chosen: Appearance | undefined;

function read(): Appearance {
  if (!chosen) {
    let saved = "";
    try {
      if (file().exists) saved = file().textSync();
    } catch {
      /* an unreadable choice must not keep the app from opening */
    }
    chosen = appearances.find((a) => a === saved) ?? "system";
  }
  return chosen;
}

const show = (next: Appearance) =>
  Mode.setColorScheme(next === "system" ? "unspecified" : next);

export const appearance: AppearanceSetting = {
  read,
  choose(next) {
    chosen = next;
    show(next);
    try {
      file().write(next);
      return true;
    } catch {
      return false;
    }
  },
};

/** Sets the saved choice when the app starts. */
export function applyAppearance() {
  if (read() !== "system") show(read());
}
