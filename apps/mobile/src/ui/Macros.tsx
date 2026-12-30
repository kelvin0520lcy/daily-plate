import { amount, nutrients, type Goals, type totals } from "@diary/core";
import { Animated, Text, View } from "react-native";
import { color, styles as s } from "./controls";
import { useReveal } from "./useReveal";

const inks = { protein: "#87DFD7", carbs: "#FFCB57", fat: "#FFB3A0" } as const;

function Bar({ ratio, ink }: { ratio: number; ink: string }) {
  const progress = useReveal(Math.min(1, ratio));
  return (
    <View
      style={{
        height: 6,
        borderRadius: 3,
        overflow: "hidden",
        backgroundColor: "#4A6DB6",
      }}
    >
      <Animated.View
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: ink,
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
        }}
      />
    </View>
  );
}

/**
 * Protein, carbs and fat side by side on a blue panel. With goals, the bars
 * fill towards them. Without, they compare the three by weight.
 */
export function Macros({
  values,
  goals,
}: {
  values: ReturnType<typeof totals>;
  goals?: Goals;
}) {
  const keys = (["protein", "carbs", "fat"] as const).filter(
    (k) => k === "protein" || values[k].known > 0,
  );
  const heaviest = Math.max(...keys.map((k) => values[k].value ?? 0), 1);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {keys.map((k) => {
        const { value, known, count } = values[k];
        const target = goals?.targets[k];
        const whole = known === count && value !== null;
        const ratio = goals
          ? whole && target
            ? value / target
            : 0
          : (value ?? 0) / heaviest;
        return (
          <View key={k} style={{ flexGrow: 1, flexBasis: 70, gap: 4 }}>
            <Text style={[s.note, { color: "#DCE6FF" }]}>
              {k === "carbs" ? "Carbs" : nutrients[k].label}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                color: color.paper,
                fontFamily: "Condensed",
                fontSize: 23,
                fontVariant: ["tabular-nums"],
              }}
            >
              {value === null ? "No data" : amount(k, value) + " g"}
            </Text>
            {(!goals || !!target) && <Bar ratio={ratio} ink={inks[k]} />}
            {known < count && value !== null ? (
              <Text style={[s.note, { color: "#DCE6FF" }]}>
                {known} of {count} known
              </Text>
            ) : target ? (
              <Text style={[s.note, { color: "#DCE6FF" }]}>
                {value !== null && value >= target && k === "protein"
                  ? "Goal met"
                  : "of " + amount(k, target) + " g"}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
