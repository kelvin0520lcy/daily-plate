import { percentOf } from "@diary/core";
import { Animated, View } from "react-native";
import { useReveal } from "./useReveal";
import { color } from "./controls";

export function GoalTrack({
  label,
  value,
  target,
  limit = false,
  gentle = false,
}: {
  label: string;
  value: number;
  target: number;
  limit?: boolean;
  /** Amber instead of red, where going over on one day is common. */
  gentle?: boolean;
}) {
  const progress = useReveal(
    target > 0 && Number.isFinite(value)
      ? Math.max(0, Math.min(1, value / target))
      : 0,
  );
  if (!(target > 0) || !Number.isFinite(value)) return null;
  const percent = percentOf(value, target);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        label + ", " + percent + "% of " + (limit ? "limit" : "goal")
      }
      accessibilityValue={{ text: percent + "%" }}
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: color.track,
        marginVertical: 6,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          height: 8,
          borderRadius: 4,
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
          backgroundColor:
            limit && value >= target
              ? gentle
                ? color.orange
                : color.red
              : color.bar,
        }}
      />
    </View>
  );
}
