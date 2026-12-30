import { Pressable, Text, View } from "react-native";
import {
  amount,
  currencies,
  display,
  type Goals,
  money,
  type Order,
  price,
  remaining,
  spending,
  totals,
} from "@diary/core";
import { MealPhoto } from "../../ui/MealPhoto";
import { Arrows } from "../../ui/Navigation";
import { Action, color, styles as s } from "../../ui/controls";
import { mealTitle } from "../catalogue/model";
import { type Meal, shift } from "./model";
import { Summary } from "./Summary";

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
      <View
        style={[s.row, { justifyContent: "space-between", flexWrap: "nowrap" }]}
      >
        <View style={{ flexShrink: 1 }}>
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
          {!goals.targets.energy && !goals.targets.protein && (
            <Text style={[s.note, { paddingBottom: 10 }]}>
              Add calorie and protein goals to see what’s left each day.
            </Text>
          )}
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
        const names = m.caption || mealTitle(m.items);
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
                {amount("energy", n.energy.value)} kcal ·{" "}
                {display(n.protein.value)} g protein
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
