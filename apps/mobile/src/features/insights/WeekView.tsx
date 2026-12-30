import { useState, useMemo } from "react";
import {
  Animated,
  View,
  Text,
  Pressable,
  useWindowDimensions,
} from "react-native";
import {
  week,
  shift,
  amount,
  shortDay,
  money,
  nutrients,
  keys,
  currencies,
} from "@diary/core";
import type { Targets } from "../../book";
import { proteinProgress } from "./proteinProgress";
import type { Diary } from "../diary/model";
import { GoalTrack } from "../../ui/GoalTrack";
import { Arrows } from "../../ui/Navigation";
import { useReveal } from "../../ui/useReveal";
import { styles as s, color } from "../../ui/controls";
const chart = 150;
const typicalDay = { energy: 2000, protein: 60 };
const limits: string[] = ["sodium", "fat", "saturatedFat", "sugar"];

function Bar({ ratio, ink }: { ratio: number; ink: string }) {
  const progress = useReveal(Math.min(1, ratio));
  return (
    <Animated.View
      style={{
        height: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, chart],
        }),
        minHeight: 4,
        backgroundColor: ink,
        width: "100%",
        borderRadius: 12,
      }}
    />
  );
}

function Tile({ value, note }: { value: string; note: string }) {
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: 140,
        gap: 2,
        padding: 14,
        borderRadius: 18,
        backgroundColor: "#F7EACD",
      }}
    >
      <Text style={[s.number, { fontFamily: "Condensed", fontSize: 24 }]}>
        {value}
      </Text>
      <Text style={s.note}>{note}</Text>
    </View>
  );
}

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
  const circle = 26 * Math.min(useWindowDimensions().fontScale, 1.35);
  const [anchor, setAnchor] = useState(date);
  const data = useMemo(
    () => week(anchor, (d) => diary.list(d, false)),
    [diary, anchor],
  );
  const goalsByDay = useMemo(
    () =>
      new Map(data.days.map(({ day }) => [day, goals.effective(day).targets])),
    [data.days, goals],
  );
  const effective = useMemo(
    () =>
      goals.effective(data.days[6]!.day < today ? data.days[6]!.day : today),
    [data.days, goals, today],
  );
  const progress = useMemo(
    () => proteinProgress(data.days, (day) => goalsByDay.get(day)?.protein),
    [data.days, goalsByDay],
  );
  const first = data.days[0]!.day,
    last = data.days[6]!.day;
  const [metric, setMetric] = useState<"energy" | "protein">("energy");
  // Goals can change midweek, so each bar carries its own mark.
  const targets = data.days.map(
    ({ day }) => goalsByDay.get(day)?.[metric] ?? 0,
  );
  // Compare with the goal only when every logged day is complete and has one.
  const logged = data.days
    .map((d, i) => ({ ...d.values[metric], target: targets[i]! }))
    .filter((d) => d.count > 0);
  const comparable =
    logged.length > 0 &&
    logged.every((d) => d.known === d.count && d.target > 0);
  const gap = comparable
    ? logged.reduce((sum, d) => sum + d.value! - d.target, 0) / logged.length
    : 0;
  const maximum = Math.max(
    // Without a goal, a small day should still look small.
    targets.some((n) => n > 0) ? 1 : typicalDay[metric],
    // Leave headroom so a goal reads as a line instead of the bar's edge.
    ...targets.map((n) => n * 1.12),
    ...data.days.map((d) => d.values[metric].value ?? 0),
  );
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
            {shortDay(first, today)} to {shortDay(last, today)}
          </Text>
          <Text style={s.note}>{data.logged} of 7 days logged</Text>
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
        {data.logged > 0 && (
          <View style={{ gap: 2 }}>
            <Text style={s.label}>
              {completeDays < data.logged
                ? "Known " + metric + " per day with data"
                : data.available[metric] === data.logged
                  ? "Average per logged day"
                  : "Average per day with data"}
            </Text>
            <Text
              style={{
                fontFamily: "Condensed",
                fontSize: 38,
                color: color.ink,
                fontVariant: ["tabular-nums"],
              }}
            >
              {amount(metric, data.average[metric]) +
                " " +
                nutrients[metric].unit}
            </Text>
            {comparable && (
              <Text style={s.note}>
                {Math.abs(gap) < 1
                  ? "Right on your goal"
                  : amount(metric, Math.abs(gap)) +
                    " " +
                    nutrients[metric].unit +
                    (gap < 0 ? " under" : " over") +
                    " your goal on average"}
              </Text>
            )}
          </View>
        )}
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
                      amount(metric, n) +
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
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[s.label, { fontSize: 12 }]}
                >
                  {n === null ? " " : amount(metric, n)}
                </Text>
                <View
                  style={{
                    width: "72%",
                    height: chart,
                    opacity: day > today ? 0.45 : 1,
                    borderRadius: 16,
                    backgroundColor: "#F4EAD4",
                    justifyContent: "flex-end",
                  }}
                >
                  {n !== null && (
                    <Bar
                      ratio={n / maximum}
                      ink={
                        metric === "protein"
                          ? color.green
                          : targets[i]! > 0 && n > targets[i]!
                            ? color.red
                            : color.orange
                      }
                    />
                  )}
                  {targets[i]! > 0 && (
                    <View
                      style={{
                        position: "absolute",
                        left: -4,
                        right: -4,
                        bottom: Math.min(
                          chart - 2,
                          (chart * targets[i]!) / maximum,
                        ),
                        height: 2,
                        borderRadius: 1,
                        backgroundColor: color.ink,
                      }}
                    />
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    s.label,
                    { fontSize: 13 },
                    { color: day === today ? color.green : color.ink },
                  ]}
                >
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
                </Text>
                <View
                  key={day === today ? "on" : "off"}
                  style={{
                    width: circle,
                    height: circle,
                    borderRadius: circle / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      day === today ? color.green : "transparent",
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 14,
                      color: day === today ? color.paper : color.muted,
                    }}
                  >
                    {Number(day.slice(-2))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      {data.logged ? (
        <>
          <Text style={s.note}>
            Tap a day to see its meals.
            {targets.some((n) => n > 0)
              ? " The dark line is your goal for that day."
              : ""}
          </Text>
          <Text style={s.heading}>Daily averages</Text>
          <View style={[s.card, { borderRadius: 20, gap: 4, padding: 16 }]}>
            {keys.map((k, i) => {
              const { known, count, value } = data.total[k];
              const days = data.available[k];
              const target = effective.targets[k];
              const mean = data.average[k];
              const unit = nutrients[k].unit;
              return (
                <View
                  key={k}
                  style={{
                    paddingVertical: 10,
                    gap: 2,
                    borderTopWidth: i ? 1 : 0,
                    borderColor: color.line,
                  }}
                >
                  <View style={[s.row, { justifyContent: "space-between" }]}>
                    <Text style={s.label}>{nutrients[k].label}</Text>
                    <Text style={s.number}>
                      {mean === null ? "No data" : amount(k, mean) + " " + unit}
                    </Text>
                  </View>
                  {!!target && mean !== null && known === count && (
                    <GoalTrack
                      label={nutrients[k].label + " average"}
                      value={mean}
                      target={target}
                      limit={limits.includes(k)}
                    />
                  )}
                  {value !== null && (
                    <Text style={s.note}>
                      {amount(k, value)} {unit} this week
                      {target
                        ? ", with a daily " +
                          (limits.includes(k) ? "limit" : "goal") +
                          " of " +
                          amount(k, target) +
                          " " +
                          unit
                        : ""}
                      .
                      {known < count
                        ? " Known for " +
                          known +
                          " of " +
                          count +
                          " foods" +
                          (days !== data.logged
                            ? " on " + days + (days === 1 ? " day" : " days")
                            : "") +
                          "."
                        : ""}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          <Text style={s.heading}>Spending</Text>
          {currencies
            .filter((c) => c === "SGD" || data.cash[c] > 0)
            .map((c) => (
              <View key={c} style={{ gap: 6 }}>
                <View style={[s.row, { alignItems: "stretch" }]}>
                  <Tile value={money(data.cash[c], c)} note="this week" />
                  <Tile
                    value={money(data.cash[c] / data.logged, c)}
                    note="per logged day"
                  />
                </View>
                {data.cash.estimated[c] > 0 && (
                  <Text style={s.note}>
                    Includes {money(data.cash.estimated[c], c)} estimated.
                  </Text>
                )}
              </View>
            ))}
          {data.cash.missing > 0 && (
            <Text style={s.note}>
              {data.cash.missing === 1
                ? "1 meal has no price and isn’t counted."
                : data.cash.missing +
                  " meals have no price and aren’t counted."}
            </Text>
          )}
          {data.cash.prepaid > 0 && (
            <Text style={s.note}>
              {data.cash.prepaid}{" "}
              {data.cash.prepaid === 1 ? "meal was" : "meals were"} prepaid.
            </Text>
          )}
        </>
      ) : (
        <Text style={s.note}>
          No meals this week. Tap a day to start logging.
        </Text>
      )}
    </>
  );
}
