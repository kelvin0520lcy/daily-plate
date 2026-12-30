import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { amount, shortDay, week } from "@diary/core";
import { color, styles as s } from "../../ui/controls";
import type { Meal } from "./model";

const size = 40;
const radius = 17.5;
const length = 2 * Math.PI * radius;

/** The week around `day`. Rings fill towards a goal. A dot means logged. */
export function WeekStrip({
  day,
  today,
  meals,
  mealsOn,
  goalOn,
  select,
}: {
  day: string;
  today: string;
  /** Meals of the open day, so the strip follows every change to it. */
  meals: Meal[];
  mealsOn: (day: string) => Meal[];
  goalOn: (day: string) => number | undefined;
  select: (day: string) => void;
}) {
  const { days } = useMemo(
    () => week(day, (d) => (d === day ? meals : d > today ? [] : mealsOn(d))),
    [day, today, meals, mealsOn],
  );
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {days.map(({ day: date, meals: entries, values }, i) => {
        const selected = date === day;
        const future = date > today;
        const target = goalOn(date);
        const eaten = values.energy.value;
        const ratio =
          target && eaten !== null ? Math.min(1, eaten / target) : 0;
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={
              shortDay(date, today) +
              (entries.length && eaten !== null
                ? ", " + amount("energy", eaten) + " kcal"
                : "")
            }
            accessibilityState={{ selected, disabled: future }}
            disabled={future}
            onPress={() => select(date)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 64,
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              opacity: future ? 0.4 : pressed ? 0.6 : 1,
            })}
          >
            <Text
              numberOfLines={1}
              style={[
                s.note,
                { fontSize: 13 },
                selected && { color: color.green, fontWeight: "700" },
              ]}
            >
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
            </Text>
            <View
              // Android can lose the rounding when only the colour changes.
              key={selected ? "on" : "off"}
              style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? color.green : "transparent",
              }}
            >
              <Svg
                width={size}
                height={size}
                style={{ position: "absolute" }}
                accessible={false}
              >
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={3}
                  stroke={selected ? "#4A6DB6" : "#EADFC7"}
                />
                {ratio > 0 && (
                  <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={3}
                    strokeLinecap="round"
                    stroke={color.orange}
                    rotation={-90}
                    origin={size / 2 + "," + size / 2}
                    strokeDasharray={[length * ratio, length]}
                  />
                )}
              </Svg>
              <Text
                style={{
                  fontFamily: "Condensed",
                  fontSize: 16,
                  color: selected ? color.paper : color.ink,
                }}
              >
                {Number(date.slice(-2))}
              </Text>
              {entries.length > 0 && !ratio && (
                <View
                  style={{
                    position: "absolute",
                    bottom: 5,
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: color.orange,
                  }}
                />
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
