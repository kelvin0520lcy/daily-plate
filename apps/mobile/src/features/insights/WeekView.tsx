import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  amount,
  type Average as Mean,
  currencies,
  inSentence,
  keys,
  money,
  nutrients,
  readable,
  shift,
  shortDay,
  totals,
  week,
} from "@diary/core";
import type { Targets } from "../../book";
import { color, styles as s } from "../../ui/controls";
import { Header, onHeader } from "../../ui/Header";
import { MealPhoto } from "../../ui/MealPhoto";
import { Arrows } from "../../ui/Navigation";
import { brand, font } from "../../ui/theme";
import { Segments } from "../../ui/Segments";
import { mealTitle } from "../catalogue/model";
import type { Diary, Meal } from "../diary/model";
import { proteinProgress } from "./proteinProgress";
import { ProteinRings } from "./ProteinRings";
import { type Column, Stripes, WeekChart } from "./WeekChart";

const metrics = ["energy", "protein", "sodium"] as const;
type Metric = (typeof metrics)[number];

const typical = { energy: 2000, protein: 60, sodium: 2000 };
const limits: string[] = ["sodium", "fat", "saturatedFat", "sugar"];
const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const days = (n: number) => n + (n === 1 ? " day" : " days");

/** Which of the logged days an average comes from. */
function source(mean: Mean, logged: number) {
  const of = " of " + days(logged);
  if (!mean.complete)
    return (
      "Known amounts only, from " +
      (mean.days < logged ? mean.days + of : days(logged))
    );
  if (mean.days < logged)
    return "From the " + mean.days + of + " with every value known";
  return "From " + days(logged);
}

/** An average with a mark where its goal or limit sits. */
function Average({
  label,
  text,
  goal,
  ratio,
  ink,
  note,
}: {
  label: string;
  text: string;
  goal?: string;
  /** Average over goal. Undefined when they can't be compared. */
  ratio?: number;
  ink: string;
  note?: string;
}) {
  const mark = 72;
  return (
    <View style={{ gap: 5 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          columnGap: 10,
        }}
      >
        <Text style={[s.text, { flexGrow: 1 }]}>{label}</Text>
        <Text style={[s.number, { fontSize: 16 }]}>{text}</Text>
        {!!goal && <Text style={s.note}>{goal}</Text>}
      </View>
      {ratio !== undefined && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={
            label + " average, " + Math.round(ratio * 100) + "% of " + goal
          }
          accessibilityValue={{ text: Math.round(ratio * 100) + "%" }}
          style={{ height: 8, borderRadius: 4, backgroundColor: color.soft }}
        >
          <View
            style={{
              height: 8,
              borderRadius: 4,
              width: `${Math.min(100, ratio * mark)}%`,
              backgroundColor: ink,
            }}
          />
          <View
            style={{
              position: "absolute",
              left: `${mark}%`,
              top: -3,
              width: 2,
              height: 14,
              backgroundColor: color.ink,
            }}
          />
        </View>
      )}
      {!!note && <Text style={s.note}>{note}</Text>}
    </View>
  );
}

function DayPanel({
  day,
  today,
  meals,
  metric,
  partial,
  open,
}: {
  day: string;
  today: string;
  meals: Meal[];
  metric: Metric;
  partial: boolean;
  open: () => void;
}) {
  const rows = meals
    .map((m) => ({
      id: m.id,
      photo: m.photo,
      name: readable(m.caption || "") || mealTitle(m.items),
      value: totals(m.items)[metric].value,
    }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const top = Math.max(1, ...rows.map((r) => r.value ?? 0));
  return (
    <View style={[s.card, { gap: 12, paddingBottom: 6 }]}>
      <View>
        <Text style={s.number}>
          {day === today && "Today so far, "}
          {new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            ...(day.slice(0, 4) !== today.slice(0, 4)
              ? { year: "numeric" }
              : {}),
            timeZone: "UTC",
          })}
        </Text>
        <Text style={s.note}>
          {!meals.length
            ? "No meals logged"
            : (meals.length === 1
                ? "1 meal"
                : meals.length + " meals, largest first") +
              (partial ? ". Some values are missing" : "")}
        </Text>
      </View>
      {rows.map((r, i) => (
        <View
          key={r.id}
          accessible
          style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <View style={{ borderRadius: 15, backgroundColor: color.track }}>
            <MealPhoto photo={r.photo} size={46} placeholder />
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Text style={[s.text, { flex: 1 }]} numberOfLines={2}>
                {r.name}
              </Text>
              <Text style={[s.number, { fontSize: 16 }]}>
                {r.value === null
                  ? "No data"
                  : amount(metric, r.value) + " " + nutrients[metric].unit}
              </Text>
            </View>
            <View
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: color.track,
              }}
            >
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  width: `${((r.value ?? 0) / top) * 100}%`,
                  backgroundColor: color.meals[Math.min(3, i)],
                }}
              />
            </View>
          </View>
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={open}
        style={{ minHeight: 48, justifyContent: "center" }}
      >
        <Text style={[s.label, { color: color.green }]}>Open this day</Text>
      </Pressable>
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
  const [anchor, setAnchor] = useState(date);
  const [picked, pick] = useState<string>();
  const [metric, setMetric] = useState<Metric>("energy");
  const data = useMemo(
    () => week(anchor, (d) => diary.list(d, false), today),
    [diary, anchor, today],
  );
  const first = data.days[0]!.day,
    last = data.days[6]!.day;
  const { goalsByDay, effective } = useMemo(() => {
    const goalsOn = goals.lookup();
    return {
      goalsByDay: new Map(
        data.days.map(({ day }) => [day, goalsOn(day).targets]),
      ),
      effective: goalsOn(last < today ? last : today),
    };
  }, [data.days, goals, last, today]);
  const progress = useMemo(
    () =>
      proteinProgress(data.days, (day) => goalsByDay.get(day)?.protein, today),
    [data.days, goalsByDay, today],
  );
  // The day opened in the diary, or the latest one with something to show.
  const chosen = useMemo(() => {
    const at = data.days.findIndex((d) => d.day === (picked ?? date));
    if (at >= 0) return at;
    const latest = data.days.map((d) => d.meals.length > 0).lastIndexOf(true);
    return Math.max(0, latest);
  }, [data.days, date, picked]);
  const day = data.days[chosen]!;
  // Photos are only read for the day on show.
  const meals = useMemo(() => diary.list(day.day), [diary, day.day]);
  const { unit } = nutrients[metric];
  const targetOn = (date: string) =>
    goalsByDay.get(date)?.[metric] ?? (metric === "sodium" ? 2000 : 0);
  const columns: Column[] = data.days.map((d, i) => {
    const { value, known, count } = d.values[metric];
    const partial = value !== null && known < count;
    const text = value === null ? "" : amount(metric, value);
    return {
      day: d.day,
      name: names[i]!,
      label:
        d.day +
        " " +
        nutrients[metric].label +
        (value === null
          ? " unavailable"
          : " " +
            text +
            " " +
            unit +
            (partial ? ", partial, known amounts only" : "")),
      value,
      text:
        d.day > today
          ? ""
          : value !== null
            ? text + (partial ? "+" : "")
            : d.meals.length
              ? "No data"
              : "None",
      bubble:
        value === null
          ? d.meals.length
            ? "No data"
            : "No meals"
          : (partial ? "At least " : "") + text + " " + unit,
      partial,
      target: targetOn(d.day),
      future: d.day > today,
      parts: d.meals
        .map((m) => totals(m.items)[metric].value ?? 0)
        .sort((a, b) => b - a),
    };
  });
  const partial = columns.filter((c) => c.partial);
  const average = data.average[metric];
  const counted = data.counted.length;
  // Today joins the averages once it is over. Alone, it shows its own totals.
  const soFar = counted > 0 && data.counted[0]!.day === today;
  const waiting = !soFar && data.logged > counted;
  const full = columns.filter(
    (c) =>
      c.value !== null &&
      !c.partial &&
      data.counted.some(({ day }) => day === c.day),
  );
  const comparable =
    !soFar && full.length > 0 && full.every((c) => c.target > 0);
  const gap = comparable
    ? full.reduce((sum, c) => sum + c.value! - c.target, 0) / full.length
    : 0;
  const word = metric === "sodium" ? "limit" : "goal";
  const shared = columns.every((c) => c.target === columns[0]!.target)
    ? columns[0]!.target
    : 0;
  const thisWeek = today >= first && today <= last;
  const lastWeek = shift(today, -7) >= first && shift(today, -7) <= last;
  // Beside an average, today needs its own number and its own words.
  const running = thisWeek && !soFar;
  const now = running ? columns.find((c) => c.day === today)! : undefined;
  const range = shortDay(first, today) + " to " + shortDay(last, today);
  return (
    <>
      <Header>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={onHeader.title}>
              {thisWeek ? "This week" : lastWeek ? "Last week" : "Progress"}
            </Text>
            <Text style={onHeader.note}>{range}</Text>
          </View>
          <Arrows
            name="week"
            tint={brand.white}
            fill={brand.veil}
            previous={() => {
              pick(undefined);
              setAnchor(shift(first, -7));
            }}
            next={
              last < today
                ? () => {
                    pick(undefined);
                    setAnchor(shift(first, 7));
                  }
                : undefined
            }
          />
        </View>
        <Text
          style={{
            marginTop: 12,
            fontFamily: font.display,
            fontSize: 20,
            lineHeight: 26,
            color: brand.white,
          }}
        >
          {progress.tracked > 0
            ? "Protein goal met on " +
              progress.met +
              "\u00a0of\u00a0" +
              progress.tracked +
              (progress.incomplete ? " full\u00a0" : "\u00a0") +
              (progress.tracked === 1 ? "day" : "days")
            : data.logged + " of 7 days logged"}
        </Text>
        <ProteinRings
          days={data.days}
          goal={(d) => goalsByDay.get(d)?.protein}
          today={today}
        />
      </Header>
      <View style={s.body}>
        <Segments
          choices={metrics.map((k) => [k, nutrients[k].label] as const)}
          value={metric}
          change={setMetric}
        />
        {data.logged > 0 && (
          <View style={{ gap: 2 }}>
            {running && <Text style={s.kicker}>Past days</Text>}
            <Text style={s.label}>
              {average.value === null ? (
                "No " + inSentence(nutrients[metric].label) + " data"
              ) : (
                <>
                  {!average.complete && "At least "}
                  <Text style={s.big}>{amount(metric, average.value)}</Text>
                  {" " +
                    unit +
                    (metric === "protein" ? " protein" : "") +
                    (soFar
                      ? " so far today"
                      : average.complete || average.days > 1
                        ? " a day"
                        : "")}
                </>
              )}
            </Text>
            <Text style={s.note}>
              {soFar
                ? "Averages start once a day is over."
                : average.value === null
                  ? waiting
                    ? "Nothing logged before today has a value."
                    : "None of the logged meals has a value."
                  : source(average, counted) +
                    "." +
                    (comparable
                      ? Math.abs(gap) < 1
                        ? " Right on your " + word + "."
                        : " " +
                          amount(metric, Math.abs(gap)) +
                          " " +
                          unit +
                          (gap < 0 ? " under " : " over ") +
                          "your " +
                          word +
                          "."
                      : "")}
            </Text>
            {!!now && waiting && (
              <Text style={[s.kicker, { marginTop: 8 }]}>
                Today so far,{" "}
                <Text style={s.number}>{inSentence(now.bubble)}</Text>
              </Text>
            )}
          </View>
        )}
        <WeekChart
          columns={columns}
          chosen={chosen}
          choose={(i) => pick(data.days[i]!.day)}
          goal={shared ? amount(metric, shared) : undefined}
          word={word}
          // Without a goal, a small day should still look small.
          floor={columns.some((c) => c.target > 0) ? 1 : typical[metric]}
        />
        {partial.length > 0 && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 18, height: 18 }}>
              <Stripes round={5} />
            </View>
            <Text style={[s.note, { flex: 1 }]}>
              {partial.length === 1
                ? "Some values are missing on this day."
                : "Some values are missing on these days."}
            </Text>
          </View>
        )}
        <DayPanel
          day={day.day}
          today={today}
          meals={meals}
          metric={metric}
          partial={columns[chosen]!.partial}
          open={() => open(day.day)}
        />
        {data.logged > 0 && (
          <>
            <View>
              <Text style={s.heading}>
                {soFar ? "Other totals today" : "Other daily averages"}
              </Text>
              {!soFar && (
                <Text style={s.note}>
                  {"From " +
                    (running
                      ? days(counted).replace(" ", " past ")
                      : days(counted)) +
                    ", unless a line says otherwise."}
                </Text>
              )}
            </View>
            <View style={{ gap: 16 }}>
              {keys
                .filter((k) => k !== metric)
                .map((k) => {
                  const target = effective.targets[k];
                  const { value: mean, complete } = data.average[k];
                  const every = complete && data.average[k].days === counted;
                  const limit = limits.includes(k);
                  const written = " " + nutrients[k].unit;
                  return (
                    <Average
                      key={k}
                      label={nutrients[k].label}
                      text={
                        mean === null
                          ? "No data"
                          : (complete ? "" : "At least ") +
                            amount(k, mean) +
                            written
                      }
                      goal={
                        target
                          ? (limit ? "limit " : "goal ") +
                            amount(k, target) +
                            written
                          : undefined
                      }
                      ratio={
                        target && mean !== null && (complete || mean >= target)
                          ? mean / target
                          : undefined
                      }
                      ink={
                        k === "protein" || k === "carbs" || k === "fat"
                          ? color[k]
                          : color.bar
                      }
                      note={
                        mean === null || every
                          ? undefined
                          : soFar
                            ? "Some values are missing"
                            : source(data.average[k], counted)
                      }
                    />
                  );
                })}
            </View>
            <Text style={s.heading}>Spending</Text>
            <View style={{ gap: 16 }}>
              {currencies
                .filter(
                  (c) => data.cash[c] > 0 || effective.limits[c] !== undefined,
                )
                .map((c) => {
                  const mean =
                    data.counted.reduce((sum, d) => sum + d.cash[c], 0) /
                    counted;
                  // A meal without a price means more was spent than this.
                  const unpriced = data.counted.some((d) => d.cash.missing > 0);
                  const limit = effective.limits[c];
                  return (
                    <Average
                      key={c}
                      label={soFar ? "Today" : "Daily average"}
                      text={(unpriced ? "At least " : "") + money(mean, c)}
                      goal={limit ? "budget " + money(limit, c) : undefined}
                      ratio={
                        limit && (!unpriced || mean >= limit)
                          ? mean / limit
                          : undefined
                      }
                      ink={color.bar}
                      note={
                        (soFar ? "" : "From " + days(counted) + ". ") +
                        money(data.cash[c], c) +
                        " this week" +
                        (waiting ? " with today" : "") +
                        (data.cash.estimated[c] > 0
                          ? ", including " +
                            money(data.cash.estimated[c], c) +
                            " estimated."
                          : ".")
                      }
                    />
                  );
                })}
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
            </View>
          </>
        )}
      </View>
    </>
  );
}
