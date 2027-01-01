import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { Icon } from "./art";
import { brand, color, font } from "./theme";

export type AddWay = "photo" | "packaged" | "type";
export const addWays: { way: AddWay; title: string; hint: string }[] = [
  {
    way: "photo",
    title: "Take a photo",
    hint: "The app names each food and estimates its weight.",
  },
  {
    way: "packaged",
    title: "Scan a barcode",
    hint: "Use the numbers on its nutrition label.",
  },
  {
    way: "type",
    title: "Search or type",
    hint: "Search for a dish or enter your own numbers.",
  },
];

const paper = {
  boxShadow: "0 1px 2px rgba(10,30,22,0.35), 0 5px 12px rgba(10,30,22,0.22)",
} as const;
const pen = "#24407A";
const bars = [
  [3, 3],
  [9, 2],
  [14, 5],
  [22, 2],
  [27, 3],
  [33, 6],
  [42, 2],
  [47, 4],
  [54, 2],
  [59, 5],
  [67, 2],
  [72, 3],
] as const;

const pictures: Record<AddWay, ReactNode> = {
  photo: (
    <View
      style={[
        paper,
        {
          padding: 6,
          paddingBottom: 14,
          backgroundColor: brand.white,
          transform: [{ rotate: "-3deg" }],
        },
      ]}
    >
      <View
        style={{
          width: 76,
          height: 62,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: brand.green,
        }}
      >
        <Icon name="Camera" tint={brand.white} size={34} />
      </View>
    </View>
  ),
  packaged: (
    <View
      style={[
        paper,
        {
          paddingVertical: 8,
          paddingHorizontal: 7,
          borderRadius: 4,
          backgroundColor: brand.white,
          transform: [{ rotate: "2deg" }],
        },
      ]}
    >
      <Svg width={78} height={64} viewBox="0 0 78 64" accessible={false}>
        {bars.map(([x, width]) => (
          <Rect
            key={x}
            x={x}
            y={2}
            width={width}
            height={50}
            fill={brand.ink}
          />
        ))}
        <Path
          d="M4 60h70"
          stroke={brand.ink}
          strokeWidth={3.5}
          strokeDasharray={[4, 3]}
        />
      </Svg>
    </View>
  ),
  type: (
    <View
      style={[
        paper,
        { backgroundColor: "#FFEFA8", transform: [{ rotate: "-2deg" }] },
      ]}
    >
      <Svg width={88} height={82} viewBox="0 0 88 82" accessible={false}>
        <Path
          d="M31 25a7 7 0 1 1-14 0 7 7 0 1 1 14 0M29.5 30.500L35 36"
          stroke={pen}
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M44 27h31M14 50h61M14 65h36"
          stroke={pen}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  ),
};

/** The three ways to add a meal, each drawn as the thing it uses. */
export function AddPictures({ add }: { add: (way: AddWay) => void }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        maxWidth: 420,
      }}
    >
      {addWays.map(({ way, title, hint }) => (
        <Pressable
          key={way}
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityHint={hint}
          onPress={() => add(way)}
          style={({ pressed }) => ({
            flex: 1,
            alignItems: "center",
            gap: 8,
            paddingVertical: 6,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <View style={{ height: 92, justifyContent: "center" }}>
            {pictures[way]}
          </View>
          <Text
            maxFontSizeMultiplier={1.5}
            style={{
              fontFamily: font.bold,
              fontSize: 14,
              lineHeight: 19,
              textAlign: "center",
              color: color.ink,
            }}
          >
            {title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
