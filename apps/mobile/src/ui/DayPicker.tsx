import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  dayName,
  monthGrid,
  monthName,
  shift,
  shortDay,
  validDay,
} from "@diary/core";
import { Icon } from "./art";
import { color, styles as s } from "./controls";
import { Arrows } from "./Navigation";

const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function DayPicker({
  title,
  value,
  today,
  change,
  allowFuture = false,
}: {
  title: string;
  value: string;
  today: string;
  change: (day: string) => void;
  allowFuture?: boolean;
}) {
  const selected = validDay(value) ? value : today;
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(selected);
  const first = month.slice(0, 8) + "01";
  const nextMonth = shift(first, 32).slice(0, 8) + "01";
  return (
    <View style={{ gap: 6, width: "100%" }}>
      <Text style={s.label}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityValue={{ text: dayName(selected, today) }}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setMonth(selected);
          setOpen(!open);
        }}
        style={[
          s.field,
          {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          },
        ]}
      >
        <Text style={s.text}>{dayName(selected, today)}</Text>
        <Icon name="Calendar" tint={color.green} size={20} />
      </Pressable>
      {open && (
        <View style={{ gap: 4, paddingTop: 6 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={s.number}>{monthName(month)}</Text>
            <Arrows
              name="month"
              previous={() => setMonth(shift(first, -1))}
              next={
                allowFuture || nextMonth <= today
                  ? () => setMonth(nextMonth)
                  : undefined
              }
            />
          </View>
          <View style={{ flexDirection: "row" }}>
            {weekdays.map((d) => (
              <Text key={d} style={[s.note, { flex: 1, textAlign: "center" }]}>
                {d}
              </Text>
            ))}
          </View>
          {monthGrid(month).map((week, i) => (
            <View key={i} style={{ flexDirection: "row" }}>
              {week.map((day, j) => {
                if (!day) return <View key={j} style={{ flex: 1 }} />;
                const active = day === selected;
                const disabled = !allowFuture && day > today;
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={shortDay(day, today)}
                    accessibilityState={{ selected: active, disabled }}
                    disabled={disabled}
                    onPress={() => {
                      change(day);
                      setOpen(false);
                    }}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 22,
                      backgroundColor: active ? color.green : "transparent",
                      borderWidth: day === today && !active ? 1 : 0,
                      borderColor: color.green,
                    }}
                  >
                    <Text
                      style={[
                        s.label,
                        {
                          color: active
                            ? color.paper
                            : disabled
                              ? color.edge
                              : color.ink,
                        },
                      ]}
                    >
                      {Number(day.slice(8))}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
