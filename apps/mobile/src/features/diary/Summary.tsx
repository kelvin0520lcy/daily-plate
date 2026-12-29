import { GoalTrack } from "../../ui/GoalTrack";
import { MealPhoto } from "../../ui/MealPhoto";
import { useState } from "react";
import { shortName } from "../catalogue/model";
import { Pressable, Text, View } from "react-native";
import {
  guide,
  totals,
  keys,
  nutrients,
  display,
  spending,
  remaining,
  money,
  currencies,
  price,
  type Goals,
  type Snapshot,
  type Order,
  type Purchase,
} from "@diary/core";
import { color, styles as s, Action } from "../../ui/controls";
import { PlateMeter } from "./PlateMeter";
import { Arrows } from "../../ui/Navigation";
import { type Meal, shift } from "./model";

export function Summary({
  items,
  goals,
}: {
  items: Snapshot[];
  goals?: Goals;
}) {
  const [expanded, toggle] = useState(false);
  const values = totals(items);
  const shown = keys.filter(
    (k, i) =>
      i < 2 ||
      (!!items.length &&
        (goals
          ? (goals.pins.includes(k) && values[k].known > 0) || expanded
          : (i === 2 &&
              values[k].known > 0 &&
              values[k].known < values[k].count) ||
            (expanded && values[k].known))),
  );
  return (
    <View style={{ gap: 9 }}>
      <PlateMeter values={values} goals={goals} />
      {!goals && (
        <Action
          title={expanded ? "Hide nutrients" : "More nutrients"}
          kind="light"
          onPress={() => toggle(!expanded)}
        />
      )}
      {shown.length > 2 && (
        <View style={[s.row, { gap: 6 }]}>
          {shown.slice(2).map((k) => {
            const { value, known, count } = values[k];
            return (
              <View
                key={k}
                style={{
                  flexGrow: 1,
                  flexBasis: 155,
                  backgroundColor: "#F7EFD9",
                  borderRadius: 15,
                  padding: 12,
                  gap: 3,
                }}
              >
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Text style={s.label}>{nutrients[k].label}</Text>
                  <Text style={s.number}>
                    {display(value) + " " + nutrients[k].unit}
                  </Text>
                </View>
                {goals && value !== null && known === count && (
                  <GoalTrack
                    label={nutrients[k].label}
                    value={value}
                    target={goals.targets[k] ?? (k === "sodium" ? 2000 : 0)}
                    limit={["sodium", "fat", "saturatedFat", "sugar"].includes(
                      k,
                    )}
                  />
                )}
                {goals && value !== null && (
                  <Text
                    style={[
                      s.note,
                      {
                        color:
                          k === "sodium" &&
                          value >= (goals.targets.sodium ?? 2000)
                            ? color.red
                            : color.ink,
                      },
                    ]}
                  >
                    {guide(k, value, known === count, goals.targets)}
                  </Text>
                )}
                {known < count && (
                  <Text style={s.note}>
                    {known} of {count} known
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}
      {goals && !!items.length && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? "Hide nutrients" : "More nutrients"}
            accessibilityState={{ expanded }}
            onPress={() => toggle(!expanded)}
            style={[
              s.row,
              {
                minHeight: 48,
                justifyContent: "space-between",
                paddingHorizontal: 6,
              },
            ]}
          >
            <Text style={[s.label, { color: color.green }]}>
              {expanded ? "Hide nutrients" : "More nutrients"}
            </Text>
            <Text style={{ fontSize: 23, color: color.green }}>
              {expanded ? "−" : "+"}
            </Text>
          </Pressable>
          {expanded && (
            <Text style={s.note}>
              Daily adult guides from HealthHub Singapore and WHO. Limits are
              ceilings. A dash means no data. Your goals take priority. Set
              personal targets in Edit goals.
            </Text>
          )}
        </>
      )}
    </View>
  );
}
export function Bill({
  purchase,
  stall,
}: {
  purchase?: Purchase;
  stall?: string;
}) {
  return (
    <Text style={s.text}>
      {[
        stall,
        price(purchase),
        purchase?.kind === "paid" ? purchase.date : undefined,
      ]
        .filter(Boolean)
        .join("  ·  ")}
    </Text>
  );
}
export function Details({ items }: { items: Snapshot[] }) {
  return (
    <View style={s.card}>
      {items.map((item, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Text style={s.heading}>{shortName(item)}</Text>
          <Text style={s.note}>
            {item.amount} g eaten · {item.batch ? "Batch" : "Values"} per{" "}
            {item.basis} g
          </Text>
          {item.source && (
            <Text style={s.note}>
              USDA · {item.source.id} · {item.source.revision}
            </Text>
          )}
          <Text style={s.text}>
            {keys
              .filter((k) => item.scaled[k] !== undefined)
              .map(
                (k) =>
                  nutrients[k].label +
                  " " +
                  display(item.scaled[k]!) +
                  " " +
                  nutrients[k].unit,
              )
              .join(" · ")}
          </Text>
        </View>
      ))}
    </View>
  );
}
export function DayView({
  day,
  today,
  meals,
  select,
  open,
  goals,
  orders,
  repeat,
  manual,
  editGoals,
}: {
  day: string;
  today: string;
  meals: Meal[];
  select: (day: string) => void;
  open: (meal: Meal) => void;
  goals: Goals;
  orders: Order[];
  repeat: (order: Order) => void;
  manual: () => void;
  editGoals: () => void;
}) {
  const cash = spending(meals.map((m) => m.purchase));
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <View>
          <Text style={s.title}>
            {day === today
              ? "Today"
              : day === shift(today, -1)
                ? "Yesterday"
                : "Diary"}
          </Text>
          <Text style={s.note}>
            {new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </Text>
        </View>
        <Arrows
          name="day"
          previous={() => select(shift(day, -1))}
          next={day < today ? () => select(shift(day, 1)) : undefined}
        />
      </View>
      {day !== today && (
        <Action
          title="Jump to today"
          kind="light"
          onPress={() => select(today)}
        />
      )}
      <Summary items={meals.flatMap((m) => m.items)} goals={goals} />
      <View
        style={{
          gap: 2,
          backgroundColor: "#F7EACD",
          paddingBottom:
            meals.length || Object.keys(goals.limits).length ? 10 : 0,
          borderRadius: 10,
          overflow: "hidden",
        }}
      >
        <View style={{ paddingHorizontal: 14, gap: 3 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={[s.kicker, { color: color.ink }]}>
              {meals.length || Object.keys(goals.limits).length
                ? "Daily spend"
                : "Daily goals"}
            </Text>
            <Pressable
              accessibilityRole="button"
              style={{ minHeight: 48, justifyContent: "center" }}
              onPress={editGoals}
            >
              <Text style={[s.label, { color: color.green }]}>Edit goals</Text>
            </Pressable>
          </View>
          {currencies.map((c) => {
            const left = remaining(cash, c, goals.limits[c]);
            if (
              (c === "MYR" || !meals.length) &&
              left === null &&
              !meals.some(
                (m) =>
                  m.purchase &&
                  m.purchase.kind !== "prepaid" &&
                  m.purchase.currency === c,
              )
            )
              return null;
            return (
              <View
                key={c}
                style={[s.row, { justifyContent: "space-between" }]}
              >
                <Text
                  style={[s.number, { fontFamily: "Condensed", fontSize: 24 }]}
                >
                  {!meals.length || cash.missing === meals.length
                    ? c + " —"
                    : (cash.estimated[c] ? "≈ " : "") + money(cash[c], c)}
                </Text>
                {left !== null && (
                  <Text
                    style={[
                      s.label,
                      { color: left < 0 ? color.red : color.ink },
                    ]}
                  >
                    {money(Math.abs(left), c)} {left < 0 ? "over" : "left"}
                    {cash.missing ? "*" : ""}
                  </Text>
                )}
              </View>
            );
          })}
          {currencies.map((c) =>
            cash.estimated[c] ? (
              <Text key={c + "estimate"} style={s.note}>
                {money(cash[c] - cash.estimated[c], c)} paid ·{" "}
                {money(cash.estimated[c], c)} estimated
              </Text>
            ) : null,
          )}
          {!!cash.missing && (
            <Text style={s.note}>
              * Excludes {cash.missing} unpriced{" "}
              {cash.missing === 1 ? "meal" : "meals"}
            </Text>
          )}
          {!!cash.prepaid && <Text style={s.note}>{cash.prepaid} prepaid</Text>}
        </View>
      </View>

      {!!orders.length && (
        <View style={{ gap: 8 }}>
          <Text style={s.kicker}>Repeat a favourite</Text>
          <View style={s.row}>
            {orders.slice(0, 3).map((o) => (
              <Action
                key={o.id}
                title={o.title}
                label={"Repeat " + o.title}
                kind="light"
                onPress={() => repeat(o)}
              />
            ))}
          </View>
        </View>
      )}
      <View
        style={[
          s.row,
          {
            justifyContent: "space-between",
            borderBottomWidth: 2,
            borderColor: color.ink,
            paddingBottom: 8,
          },
        ]}
      >
        <View>
          <Text style={s.heading}>Logged meals</Text>
          {!!meals.length && <Text style={s.note}>{meals.length} logged</Text>}
        </View>
        <Pressable
          accessibilityLabel="Add meal"
          accessibilityRole="button"
          onPress={manual}
          style={{
            minHeight: 48,
            justifyContent: "center",
            backgroundColor: color.green,
            paddingHorizontal: 15,
            borderRadius: 24,
          }}
        >
          <Text style={[s.label, { color: color.paper }]}>
            + Enter manually
          </Text>
        </Pressable>
      </View>
      {!meals.length && (
        <View style={{ gap: 4 }}>
          <Text style={s.number}>No meals yet</Text>
          <Text style={s.note}>Tap the camera to photograph a meal.</Text>
        </View>
      )}
      {meals.map((m) => {
        const names = m.caption || m.items.map(shortName).join(", ");
        const n = totals(m.items);
        return (
          <Pressable
            key={m.id}
            style={[s.row, s.rule, { paddingTop: 0, minHeight: 56 }]}
            accessibilityRole="button"
            accessibilityLabel={"Open " + names}
            onPress={() => open(m)}
          >
            <MealPhoto photo={m.photo} size={62} />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={s.number}>{names}</Text>
              {!!m.stall && <Text style={s.note}>{m.stall}</Text>}
              <Text style={s.note}>
                {display(n.energy.value)} kcal · {display(n.protein.value)} g
                protein
                {n.energy.known < m.items.length ||
                n.protein.known < m.items.length
                  ? " · partial"
                  : ""}
              </Text>
            </View>
            <Text style={s.label}>{price(m.purchase)} ›</Text>
          </Pressable>
        );
      })}
    </>
  );
}
