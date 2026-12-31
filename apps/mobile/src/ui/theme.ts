import { Appearance } from "react-native";

/** Fixed greens and yellows used on the header, which looks the same in both modes. */
export const brand = {
  green: "#0C3B2E",
  ink: "#13211B",
  yolk: "#F7B52C",
  white: "#FFFFFF",
  soft: "#BFD6CB",
  /** Tracks and round buttons on green. */
  veil: "rgba(255,255,255,0.14)",
  protein: "#6FCB97",
  carbs: "#7DB6F0",
  fat: "#F0916F",
} as const;

const light = {
  ink: "#13211B",
  /** Buttons, links and selected choices. Text on it uses `paper`. */
  green: "#0C3B2E",
  paper: "#FFFFFF",
  /** Menus that lie over the page. */
  float: "#FFFFFF",
  muted: "#55635C",
  soft: "#EFF3F0",
  /** Quiet buttons. See-through, so that they also show on `soft` cards. */
  quiet: "rgba(12,59,46,0.08)",
  pressed: "#E1E9E4",
  track: "#DCE4DF",
  line: "#E3E9E5",
  edge: "#A3B2AA",
  orange: "#F7B52C",
  red: "#B3261E",
  blush: "#FBE9E7",
  honey: "#FDF0CF",
  bar: "#2F7A5C",
  barSoft: "#A9CFBC",
  protein: "#1F8A5B",
  carbs: "#3B7FC4",
  fat: "#D8694A",
  /** Meals of one day, largest first. */
  meals: ["#0C3B2E", "#3F8F6D", "#8CC3A6", "#C3DDD0"],
};
type Palette = typeof light;
const dark: Palette = {
  ink: "#EAF1ED",
  green: "#9BD8B0",
  paper: "#0E1613",
  float: "#22342C",
  muted: "#A3B5AC",
  soft: "#1D2B25",
  quiet: "rgba(155,216,176,0.14)",
  pressed: "#283A32",
  track: "#2A3A33",
  line: "#24332C",
  edge: "#5F736A",
  orange: "#F7B52C",
  red: "#FFB4A8",
  blush: "#3E211D",
  honey: "#3A2F14",
  bar: "#6FCB97",
  barSoft: "#3C6B56",
  protein: "#6FCB97",
  carbs: "#7DB6F0",
  fat: "#F0916F",
  meals: ["#9BD8B0", "#6FA98A", "#4C7F66", "#365C4A"],
};

/**
 * Picks the value for the phone's current mode each time it is read. The shell
 * redraws every screen when the mode changes, so no screen has to follow it.
 */
export function themed<T extends object>(make: (color: Palette) => T): T {
  const day = make(light);
  const night = make(dark);
  return new Proxy(day, {
    get: (_, key) =>
      Reflect.get(Appearance.getColorScheme() === "dark" ? night : day, key),
  });
}
export const color = themed((palette) => palette);

/** One family per weight, because Android can't thicken a loaded font well. */
export const font = {
  text: "Text",
  semi: "TextSemi",
  bold: "TextBold",
  display: "Display",
  heavy: "DisplayHeavy",
} as const;
