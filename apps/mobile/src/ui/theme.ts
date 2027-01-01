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
  /** The part of a full ring that is over the goal. */
  over: "#D9694A",
} as const;

const light = {
  ink: "#13211B",
  /** Buttons, links and selected choices. Text on it uses `paper`. */
  green: "#0C3B2E",
  paper: "#FFFFFF",
  /** Menus that lie over the page. */
  float: "#FFFFFF",
  muted: "#52635A",
  soft: "#E9F1ED",
  /** Quiet buttons. See-through, so that they also show on `soft` cards. */
  quiet: "rgba(12,59,46,0.08)",
  track: "#DCE4DF",
  line: "#E3E9E5",
  edge: "#7F9488",
  orange: "#F7B52C",
  red: "#B3261E",
  blush: "#FBE9E7",
  honey: "#FDF0CF",
  bar: "#2F7A5C",
  barSoft: "#A9CFBC",
  protein: "#1F8A5B",
  carbs: "#3B7FC4",
  fat: "#D8694A",
  sodium: "#B27A0C",
  /** Paper things: photo prints, the bill, the plate and its rim. */
  print: "#FFFFFF",
  slip: "#FFFFFF",
  plate: "#FFFFFF",
  well: "#F8FAF8",
  rim: "#E3EAE5",
  /** The small plates of the week, dimmer at night. */
  day: "#FFFFFF",
  dayWell: "#E3EAE5",
  tape: "rgba(247,197,72,0.88)",
  /** Handwriting, and the note it can lie on. */
  pen: "#24407A",
  note: "#FFEFA8",
  noteInk: "#13211B",
  noteEdge: "#8A6A12",
  /** One for each meal of the day. */
  kinds: {
    breakfast: "#F7CB6B",
    lunch: "#F0A08C",
    dinner: "#8CC5CF",
    supper: "#9C8FD0",
    snack: "#A9C77C",
    other: "#C9D3CE",
  },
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
  sodium: "#F0B93F",
  print: "#CBD5CF",
  slip: "#2B4137",
  plate: "#21342B",
  well: "#17241E",
  rim: "#3F5A4E",
  day: "#6B8579",
  dayWell: "#3F5A4E",
  tape: "rgba(214,167,62,0.9)",
  pen: "#B9CCF2",
  note: "#3A2F14",
  noteInk: "#F6EBC8",
  noteEdge: "#D7A136",
  kinds: {
    breakfast: "#D9AC4C",
    lunch: "#D98974",
    dinner: "#6FA9B4",
    supper: "#8A7DC4",
    snack: "#86A65A",
    other: "#5F736A",
  },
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
  /** Short headings only, never numbers or anything typed in. */
  hand: "Hand",
} as const;
