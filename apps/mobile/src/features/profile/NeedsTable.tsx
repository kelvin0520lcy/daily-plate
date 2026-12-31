import { Text, View } from "react-native";
import { amount, keys, nutrients, type Values } from "@diary/core";
import { color, styles as s } from "../../ui/controls";

const limits = ["fat", "saturatedFat", "sodium"];

/** Estimates beside the goals already set, so a change is never a surprise. */
export function NeedsTable({
  estimate,
  current,
}: {
  estimate: Values;
  current: Values;
}) {
  return (
    <View>
      {keys
        .filter((k) => estimate[k] !== undefined)
        .map((k) => {
          const now = current[k];
          // Joined, so a unit never starts a line of its own.
          const unit = "\u00a0" + nutrients[k].unit;
          return (
            <View
              key={k}
              accessible
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                columnGap: 12,
                paddingVertical: 9,
                borderBottomWidth: 1,
                borderColor: color.line,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{nutrients[k].label}</Text>
                {now !== undefined && (
                  <Text style={s.note}>
                    {now === estimate[k]
                      ? "Same as your goal"
                      : "Your goal is " + amount(k, now) + unit}
                  </Text>
                )}
              </View>
              <Text style={[s.number, { flexShrink: 1, textAlign: "right" }]}>
                {limits.includes(k)
                  ? "Up to "
                  : k === "fibre"
                    ? "At least "
                    : ""}
                {amount(k, estimate[k]!)}
                {unit}
              </Text>
            </View>
          );
        })}
    </View>
  );
}
