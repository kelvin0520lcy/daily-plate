import { useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { color } from "./controls";
import { font } from "./theme";
import { useGlide } from "./useGlide";

/** A few choices side by side, with a marker that slides to the chosen one. */
export function Segments<T extends string>({
  name,
  choices,
  value,
  change,
}: {
  /** What the choices are about, read out before each one. */
  name?: string;
  choices: (readonly [value: T, label: string])[];
  value: T;
  change: (value: T) => void;
}) {
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 8) / choices.length;
  const thumb = useGlide(choices.findIndex(([v]) => v === value) * step, 240);
  return (
    <View
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{
        flexDirection: "row",
        padding: 4,
        borderRadius: 28,
        backgroundColor: color.quiet,
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 4,
          bottom: 4,
          left: 4,
          width: step,
          borderRadius: 24,
          backgroundColor: color.green,
          transform: [{ translateX: thumb }],
        }}
      />
      {choices.map(([k, label]) => (
        <Pressable
          key={k}
          accessibilityRole="button"
          accessibilityLabel={(name ? name + ", " : "") + label}
          accessibilityState={{ selected: value === k }}
          onPress={() => change(k)}
          style={{
            flex: 1,
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 4,
          }}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.1}
            style={{
              fontFamily: font.bold,
              fontSize: 15,
              color: value === k ? color.paper : color.ink,
            }}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
