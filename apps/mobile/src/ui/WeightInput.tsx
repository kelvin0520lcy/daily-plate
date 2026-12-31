import { useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { display, readDecimal } from "@diary/core";
import { type IconName, Icon } from "./art";
import { color, styles as s } from "./controls";
import { font } from "./theme";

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
}: {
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
  const { fontScale } = useWindowDimensions();
  // Typing shows every digit. Otherwise one decimal says enough.
  const [typing, setTyping] = useState(false);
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
        <View style={{ flexDirection: "row", alignItems: "baseline" }}>
          <TextInput
            accessibilityLabel={name + " grams"}
            value={shown}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            onChangeText={change}
            keyboardType="decimal-pad"
            selectTextOnFocus
            maxLength={7}
            maxFontSizeMultiplier={1.15}
            style={{
              // Android selects the old number at the first layout after
              // focus. The extra point makes that happen before the first
              // digit, which the second one would otherwise replace.
              width:
                (Math.max(2, shown.length) * 23 + 10) *
                  Math.min(1.15, fontScale) +
                (typing ? 1 : 0),
              // Any lower and the field scrolls its own text, not the page.
              minHeight: 64,
              marginVertical: -4,
              padding: 0,
              textAlign: "right",
              fontFamily: font.heavy,
              fontSize: 40,
              letterSpacing: -1,
              color: valid ? color.ink : color.red,
            }}
          />
          <Text style={[s.heading, { marginLeft: 4 }]}>g</Text>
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
