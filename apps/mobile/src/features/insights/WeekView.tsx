import { useState, useMemo } from "react";
import { View, Text, Pressable } from "react-native";
import {
  week,
  shift,
  display,
  money,
  nutrients,
  keys,
  currencies,
} from "@diary/core";
import type { Targets } from "../../book";
import { proteinProgress } from "./proteinProgress";
import type { Diary } from "../diary/model";
import { Arrows } from "../../ui/Navigation";
import { styles as s, color } from "../../ui/controls";
export function WeekView({
  goals,
  diary,
  date,
  today,
  open,
}: {
  goals: Targets;
  diary: Diary;
  date: string;
  today: string;
  open: (day: string) => void;
}) {
  const [anchor, setAnchor] = useState(date);
  const data = useMemo(
    () => week(anchor, (d) => diary.list(d, false)),
    [diary, anchor],
  );
  const progress = useMemo(
    () =>
      proteinProgress(data.days, (day) => goals.effective(day).targets.protein),
    [data.days, goals],
  );
  const first = data.days[0]!.day,
    last = data.days[6]!.day;
  const peak = Math.max(1, ...data.days.map((d) => d.values.energy.value ?? 0));
  const [metric, setMetric] = useState<"energy" | "protein">("energy");
  const maximum =
    metric === "energy"
      ? peak
      : Math.max(1, ...data.days.map((d) => d.values.protein.value ?? 0));
  const completeDays = data.days.filter(
    ({ values }) =>
      values[metric].count > 0 && values[metric].known === values[metric].count,
  ).length;
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.title}>Progress</Text>
        <Arrows
          name="week"
          previous={() => setAnchor(shift(first, -7))}
          next={last < today ? () => setAnchor(shift(first, 7)) : undefined}
        />
      </View>
      <View
        style={{
          backgroundColor: "#FFFDF6",
          borderRadius: 22,
          padding: 14,
          borderColor: color.line,
          borderWidth: 1,
          gap: 14,
        }}
      >
        <View style={{ gap: 3 }}>
          <Text style={s.kicker}>
            {first} — {last}
          </Text>
          <Text style={s.heading}>{data.logged} of 7 days logged</Text>
        </View>
        <View
          style={{
            flexDirection: "row",
            borderRadius: 16,
            padding: 4,
            backgroundColor: "#F4EAD4",
          }}
        >
          {(["energy", "protein"] as const).map((k) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={nutrients[k].label}
              accessibilityState={{ selected: metric === k }}
              onPress={() => setMetric(k)}
              style={{
                flex: 1,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: metric === k ? color.green : "transparent",
                borderRadius: 13,
              }}
            >
              <Text
                style={[
                  s.label,
                  { color: metric === k ? color.paper : color.ink },
                ]}
              >
                {nutrients[k].label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Text style={s.label}>
            {completeDays < data.logged
              ? "Known " + metric + " per day with data"
              : data.available[metric] === data.logged
                ? "Per logged day"
                : "Per day with data"}
          </Text>
          <Text style={s.number}>
            {display(data.average[metric]) + " " + nutrients[metric].unit}
          </Text>
        </View>
        {completeDays < data.logged && (
          <Text style={s.note}>
            {completeDays} of {data.logged} logged days have complete {metric}{" "}
            values.{" "}
            {data.available[metric]
              ? "Average across " +
                data.available[metric] +
                (data.available[metric] === 1 ? " day" : " days") +
                " with data, including known amounts on partial days."
              : "No recorded amounts to average."}
          </Text>
        )}
        {metric === "protein" &&
          (progress.tracked > 0 || progress.incomplete > 0) && (
            <View style={{ gap: 4 }}>
              {progress.tracked > 0 && (
                <Text style={[s.label, { color: color.green }]}>
                  Protein goal met on {progress.met} of {progress.tracked}{" "}
                  tracked {progress.tracked === 1 ? "day" : "days"}
                </Text>
              )}
              {progress.incomplete > 0 && (
                <Text style={s.note}>
                  Goal checks use only complete days with a target. Skipped{" "}
                  {progress.incomplete}{" "}
                  {progress.incomplete === 1 ? "day" : "days"} with missing
                  protein.
                </Text>
              )}
            </View>
          )}
        <View style={{ flexDirection: "row", gap: 3, alignItems: "flex-end" }}>
          {data.days.map(({ day, values }, i) => {
            const n = values[metric].value;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  day +
                  " " +
                  nutrients[metric].label +
                  (n === null
                    ? " unavailable"
                    : " " +
                      display(n) +
                      " " +
                      nutrients[metric].unit +
                      (values[metric].known < values[metric].count
                        ? ", partial, known amounts only"
                        : ""))
                }
                disabled={day > today}
                key={day}
                onPress={() => open(day)}
                style={{ flex: 1, alignItems: "center", gap: 6 }}
              >
                <Text style={[s.label, { fontSize: 12 }]}>{display(n)}</Text>
                <View
                  style={{
                    width: "64%",
                    height: 96,
                    borderRadius: 16,
                    backgroundColor: "#F4EAD4",
                    justifyContent: "flex-end",
                  }}
                >
                  <View
                    style={{
                      height: n === null ? 0 : Math.max(4, (96 * n) / maximum),
                      backgroundColor:
                        n === null
                          ? color.line
                          : metric === "energy"
                            ? color.red
                            : color.green,
                      width: "100%",
                      borderRadius: 16,
                    }}
                  />
                </View>
                <Text
                  style={[
                    s.label,
                    { color: day === today ? color.green : color.ink },
                  ]}
                >
                  {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"][i]}
                </Text>
                <Text
                  style={[
                    s.note,
                    {
                      color: day === today ? color.paper : color.muted,
                      backgroundColor:
                        day === today ? color.green : "transparent",
                      textAlign: "center",
                      borderRadius: 12,
                      minWidth: 24,
                      paddingVertical: 2,
                    },
                  ]}
                >
                  {day.slice(-2)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {data.logged ? (
        <>
          <Text style={s.note}>
            Tap a day for meals. Each average uses days with values for that
            nutrient. A dash means no data.
          </Text>
          <View style={[s.card, { borderRadius: 18, gap: 6 }]}>
            <View style={s.row}>
              <Text style={[s.kicker, { flex: 1 }]}>Nutrient</Text>
              <Text style={s.kicker}>Total</Text>
              <Text style={[s.kicker, { width: 62, textAlign: "right" }]}>
                Avg
              </Text>
            </View>
            {keys.map((k) => {
              const n = data.total[k];
              return (
                <View key={k} style={[s.row, s.rule]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>
                      {nutrients[k].label} ({nutrients[k].unit})
                    </Text>
                    <Text style={s.note}>
                      {n.known}/{n.count} items
                      {data.available[k] !== data.logged &&
                      data.available[k] > 0
                        ? " · " +
                          data.available[k] +
                          (data.available[k] === 1 ? " day" : " days")
                        : ""}
                    </Text>
                  </View>
                  <Text style={s.number}>{display(n.value)}</Text>
                  <Text style={[s.number, { width: 62, textAlign: "right" }]}>
                    {display(data.average[k])}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text style={s.heading}>Spending</Text>
          {currencies.map((c) => (
            <Text style={s.number} key={c}>
              {c} ·{" "}
              {data.logged
                ? money(data.cash[c], c) +
                  " total  /  " +
                  money(data.cash[c] / data.logged, c) +
                  " per logged day" +
                  (data.cash.estimated[c]
                    ? " · " + money(data.cash.estimated[c], c) + " estimated"
                    : "")
                : "—"}
            </Text>
          ))}
          <Text style={s.note}>
            {data.cash.missing} unpriced · {data.cash.prepaid} prepaid. Unpriced
            meals are excluded from these figures. Partial nutrient totals
            include known amounts only.
          </Text>
        </>
      ) : (
        <Text style={s.note}>
          No meals this week. Tap a day to start logging.
        </Text>
      )}
    </>
  );
}
