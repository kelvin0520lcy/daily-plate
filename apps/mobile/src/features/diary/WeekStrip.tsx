import { useMemo } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { amount, shift, shortDay, week } from "@diary/core";
import { Icon } from "../../ui/art";
import { DayPlate } from "../../ui/Plate";
import { brand, font } from "../../ui/theme";
import type { Meal } from "./model";

function Turn({
  icon,
  label,
  onPress,
}: {
  icon: "Back" | "Next";
  label: string;
  onPress: () => void;
}) {
  const small = useWindowDimensions().width < 350;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: small ? 40 : 48,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.5 : 1,
      })}
    >
      <Icon name={icon} tint={brand.soft} size={20} />
    </Pressable>
  );
}

/** The week around `day`. Each yolk grows towards that day's goal. */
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
  const later = shift(day, 7);
  return (
    <View style={{ flexDirection: "row" }}>
      <Turn
        icon="Back"
        label="Previous week"
        onPress={() => select(shift(day, -7))}
      />
      {days.map(({ day: date, meals: entries, values }, i) => {
        const selected = date === day;
        const future = date > today;
        const target = goalOn(date);
        const { value: eaten, known, count } = values.energy;
        const complete = known === count;
        // Like the big plate, a day with unknown calories is never filled.
        const share = target && eaten !== null && complete ? eaten / target : 0;
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={
              shortDay(date, today) +
              (entries.length && eaten !== null
                ? (complete ? ", " : ", at least ") +
                  amount("energy", eaten) +
                  " kcal"
                : "")
            }
            accessibilityState={{ selected, disabled: future }}
            testID={date === shift(today, -1) ? "yesterday" : undefined}
            disabled={future}
            onPress={() => select(date)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 60,
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <DayPlate
              // Logged without a goal or every value still leaves a small yolk.
              share={share || (entries.length ? 0.01 : 0)}
              on={selected}
              future={future}
            />
            <View
              style={{
                borderBottomWidth: 3,
                borderColor: selected ? brand.yolk : "transparent",
              }}
            >
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
                style={{
                  fontFamily: selected ? font.bold : font.text,
                  fontSize: 13,
                  lineHeight: 18,
                  color: future ? "#A3C2B4" : brand.white,
                }}
              >
                {"MTWTFSS"[i] + " " + Number(date.slice(-2))}
              </Text>
            </View>
          </Pressable>
        );
      })}
      {days[6]!.day < today && (
        <Turn
          icon="Next"
          label="Next week"
          onPress={() => select(later < today ? later : today)}
        />
      )}
    </View>
  );
}
