import type { ReactNode } from "react";
import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { brand, color, font } from "./theme";

/** A yellow pen stroke, as wide as the box around it. */
export function Stroke() {
  return (
    <Svg
      width="100%"
      height={7}
      viewBox="0 0 100 7"
      preserveAspectRatio="none"
      accessible={false}
    >
      <Path
        d="M1 4.5Q30 2 55 3.6T99 3"
        stroke={brand.yolk}
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
    </Svg>
  );
}

/**
 * A short heading in pen. Only for words the app itself writes: names and
 * numbers stay in print, where every letter and script is easy to read.
 */
export function Handwritten({
  children,
  size = 30,
  aside,
  ink = color.pen,
}: {
  children: string;
  size?: number;
  /** Beside the heading, such as "2 meals". */
  aside?: ReactNode;
  ink?: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "flex-end",
        justifyContent: "space-between",
        columnGap: 12,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          style={{
            fontFamily: font.hand,
            fontSize: size,
            lineHeight: size * 1.12,
            color: ink,
          }}
        >
          {children}
        </Text>
        <View style={{ width: "78%", marginTop: -2 }}>
          <Stroke />
        </View>
      </View>
      {typeof aside === "string" ? (
        <Text
          style={{
            fontFamily: font.text,
            fontSize: 14,
            lineHeight: 20,
            color: color.muted,
          }}
        >
          {aside}
        </Text>
      ) : (
        aside
      )}
    </View>
  );
}
