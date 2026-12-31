import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { amount, shortDay, week } from "@diary/core";
import { onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";
import type { Meal } from "./model";

const size = 38;
const radius = 17;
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
    () =>
      week(
        day,
        (d) => (d === day ? meals : d > today ? [] : mealsOn(d)),
        today,
      ),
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
              minHeight: 62,
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              opacity: future ? 0.4 : pressed ? 0.6 : 1,
            })}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={[
                onHeader.note,
                { fontSize: 13 },
                selected && { color: brand.white, fontFamily: font.bold },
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
                backgroundColor: selected ? brand.white : "transparent",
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
                  strokeWidth={2.5}
                  stroke={selected ? "#DCE4DF" : brand.veil}
                />
                {ratio > 0 && (
                  <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    stroke={brand.yolk}
                    rotation={-90}
                    origin={size / 2 + "," + size / 2}
                    strokeDasharray={[length * ratio, length]}
                  />
                )}
              </Svg>
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  fontFamily: font.bold,
                  fontSize: 14,
                  color: selected ? brand.ink : brand.white,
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
                    backgroundColor: brand.yolk,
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
