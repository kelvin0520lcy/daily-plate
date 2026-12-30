import { percentOf } from "@diary/core";
import { View } from "react-native";
import { color } from "./controls";

export function GoalTrack({
  label,
  value,
  target,
  limit = false,
}: {
  label: string;
  value: number;
  target: number;
  limit?: boolean;
}) {
  if (!(target > 0) || !Number.isFinite(value)) return null;
  const percent = percentOf(value, target);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        label + " · " + percent + "% of " + (limit ? "limit" : "goal")
      }
      accessibilityValue={{ text: percent + "%" }}
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: "#E7DDC8",
        marginVertical: 6,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 8,
          borderRadius: 4,
          width: `${Math.min(100, percent)}%`,
          backgroundColor: limit && value >= target ? color.red : color.green,
        }}
      />
    </View>
  );
}
