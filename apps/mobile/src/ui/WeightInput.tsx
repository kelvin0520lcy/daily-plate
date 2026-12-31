import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { display, readDecimal } from "@diary/core";
import { type IconName, Icon } from "./art";
import { color, styles as s } from "./controls";
import { font } from "./theme";

const digits = {
  fontFamily: font.heavy,
  fontSize: 40,
  letterSpacing: -1,
} as const;

function Step({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: color.quiet,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} tint={color.green} weight={2.2} />
    </Pressable>
  );
}

/** Grams as a large number to type over, with a step on either side. */
export function WeightInput({
  name,
  value,
  change,
  tick,
  fallback,
  note,
  asked = 0,
}: {
  /** Grows each time something else on the page asks to type here. */
  asked?: number;
  /** The food, as in "Rice grams", "Less Rice" and "More Rice". */
  name: string;
  value: string;
  change: (grams: string) => void;
  /** How much one press adds. */
  tick: number;
  /** Where the steps start when the field holds no usable weight. */
  fallback: number;
  note?: string;
}) {
  // Typing shows every digit. Otherwise one decimal says enough.
  const [typing, setTyping] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (asked) input.current?.focus();
  }, [asked]);
  const grams = readDecimal(value);
  const valid = grams > 0 && grams <= 10000;
  const shown = valid && !typing ? display(grams) : value;
  const step = (by: number) => {
    const next = Math.round(((valid ? grams : fallback) + by) * 10) / 10;
    change(String(Math.min(10000, Math.max(1, next))));
  };
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Step icon="Less" label={"Less " + name} onPress={() => step(-tick)} />
      <View style={{ flex: 1, alignItems: "center" }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "baseline",
            marginVertical: -4,
          }}
        >
          <View style={{ minHeight: 64, justifyContent: "center" }}>
            <Text
              // Gives the field its width. The extra room while typing also
              // makes Android select the old number at once, and not after
              // the first new digit, which the second one would replace.
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
              style={[
                digits,
                { minWidth: 34, paddingRight: typing ? 14 : 8, opacity: 0 },
              ]}
            >
              {shown}
            </Text>
            <TextInput
              ref={input}
              accessibilityLabel={name + " grams"}
              value={shown}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              onChangeText={change}
              keyboardType="decimal-pad"
              selectTextOnFocus
              maxLength={7}
              maxFontSizeMultiplier={1.15}
              // Aligned to the left: Android treats any other single line as
              // very long, and then a swipe on it never scrolls the page.
              style={[
                StyleSheet.absoluteFill,
                digits,
                {
                  padding: 0,
                  textAlign: "left",
                  color: valid ? color.ink : color.red,
                },
              ]}
            />
          </View>
          <Text style={s.heading}>g</Text>
        </View>
        {(!valid || !!note) && (
          <Text style={[s.note, { textAlign: "center" }]}>
            {valid ? note : "Enter a weight in grams"}
          </Text>
        )}
      </View>
      <Step icon="Add" label={"More " + name} onPress={() => step(tick)} />
    </View>
  );
}
