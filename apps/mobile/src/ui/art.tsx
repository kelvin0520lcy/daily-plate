import Svg, { Circle, Path } from "react-native-svg";
import { brand, color } from "./theme";

/** The D from the app icon, without its background. */
export function Logo({
  size = 30,
  body = brand.white,
}: {
  size?: number;
  body?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="19 18 63 64" accessible={false}>
      <Path
        d="M27 20h23a30 30 0 0 1 0 60H27a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z"
        fill={body}
      />
      <Circle cx="50" cy="50" r="15.5" fill={brand.yolk} />
    </Svg>
  );
}

const paths = {
  Diary: "M4 6h16M4 12h16M4 18h10",
  Saved: "M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 12.5V21M17 3c-2 1.5-2.5 4-2.5 7H17v11",
  Week: "M5 20v-7M12 20V5M19 20V10",
  Add: "M12 5v14M5 12h14",
  Less: "M5 12h14",
  Close: "M6 6l12 12M18 6L6 18",
  Camera:
    "M4 8h3l1.8-2.5h6.4L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM15.4 13.2a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0",
  Barcode: "M4 7V5h3M17 5h3v2M20 17v2h-3M7 19H4v-2M8 9v6M12 9v6M16 9v6",
  Pen: "M5 19l1-4L16 5l3 3L9 18z",
  Back: "M15 5l-7 7 7 7",
  Next: "M9 5l7 7-7 7",
  Calendar: "M4 6h16v14H4zM8 3v5M16 3v5M4 11h16",
  Profile: "M4 21c0-5 3.5-7 8-7s8 2 8 7M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  Search: "M17 11a6 6 0 1 1-12 0 6 6 0 1 1 12 0M15.5 15.5L20 20",
  Check: "M5 12.5l4.5 4.5L19 7.5",
  Move: "M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5",
  Bin: "M5 7h14M10 4h4M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5",
  Bell: "M6 17V11a6 6 0 0 1 12 0v6M4 17h16M10 20.5h4M12 5V3",
  Undo: "M5 12a7 7 0 1 0 2.5-5.3M5 4v4h4",
} as const;
export type IconName = keyof typeof paths;

export function Icon({
  name,
  tint = color.ink,
  size = 24,
  weight = 1.9,
}: {
  name: IconName;
  tint?: string;
  size?: number;
  weight?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessible={false}
      style={{ flexShrink: 0 }}
    >
      <Path
        d={paths[name]}
        fill="none"
        stroke={tint}
        strokeWidth={weight}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}
