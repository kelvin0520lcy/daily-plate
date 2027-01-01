import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { kindNames, mealKinds, type MealKind } from "@diary/core";
import { color, styles as s } from "./controls";
import { font } from "./theme";

/** Which meal of the day it was. Nothing is marked while that isn't known. */
export function KindPicker({
  title = "Which meal is this?",
  note,
  value,
  change,
}: {
  title?: string;
  note?: string;
  value?: MealKind;
  change: (kind: MealKind) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 270 * fontScale;
  return (
    <View style={{ gap: 8 }}>
      <Text style={[s.heading, { fontSize: 17, lineHeight: 23 }]}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {mealKinds.map((kind) => {
          const selected = kind === value;
          return (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityLabel={"Meal, " + kindNames[kind]}
              accessibilityState={{ selected }}
              onPress={() => change(kind)}
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: narrow ? "45%" : "30%",
                minHeight: 48,
                paddingHorizontal: 6,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
                backgroundColor: selected ? color.green : color.quiet,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text
                style={{
                  fontFamily: font.bold,
                  fontSize: 15,
                  color: selected ? color.paper : color.ink,
                }}
              >
                {kindNames[kind]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!!note && <Text style={s.note}>{note}</Text>}
    </View>
  );
}
