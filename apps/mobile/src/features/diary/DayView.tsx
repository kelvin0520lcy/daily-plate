import { Pressable, ScrollView, Text, View } from "react-native";
import {
  amount,
  currencies,
  display,
  listed,
  type Goals,
  money,
  type Order,
  price,
  readable,
  remaining,
  spending,
  totals,
} from "@diary/core";
import { GoalTrack } from "../../ui/GoalTrack";
import { MealPhoto } from "../../ui/MealPhoto";
import { Arrows } from "../../ui/Navigation";
import { Action, color, styles as s } from "../../ui/controls";
import { mealTitle } from "../catalogue/model";
import { type Meal, shift } from "./model";
import { Summary } from "./Summary";
import { WeekStrip } from "./WeekStrip";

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
  estimateGoals,
  mealsOn,
  goalOn,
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
  estimateGoals: () => void;
  mealsOn: (day: string) => Meal[];
  goalOn: (day: string) => number | undefined;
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
      <WeekStrip
        day={day}
        today={today}
        meals={meals}
        mealsOn={mealsOn}
        goalOn={goalOn}
        select={select}
      />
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
            meals.length || Object.keys(goals.limits).length ? 14 : 0,
          borderRadius: 18,
          overflow: "hidden",
        }}
      >
        <View style={{ paddingHorizontal: 16, gap: 3 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={[s.kicker, { color: color.ink }]}>
              {meals.length || Object.keys(goals.limits).length
                ? "Spending"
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
            <View style={{ paddingBottom: 6 }}>
              <Text style={s.note}>
                Add calorie and protein goals to see what’s left each day.
              </Text>
              <Pressable
                accessibilityRole="button"
                style={{ minHeight: 48, justifyContent: "center" }}
                onPress={estimateGoals}
              >
                <Text style={[s.label, { color: color.green }]}>
                  Estimate them for me
                </Text>
              </Pressable>
            </View>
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
            const unknown = !meals.length || cash.missing === meals.length;
            const limit = goals.limits[c];
            return (
              <View key={c}>
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Text
                    style={[
                      s.number,
                      { fontFamily: "Condensed", fontSize: 26 },
                    ]}
                  >
                    {!meals.length
                      ? money(0, c)
                      : unknown
                        ? "No price yet"
                        : (cash.estimated[c] ? "About " : "") +
                          money(cash[c], c)}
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
                {!!limit && !unknown && (
                  <GoalTrack
                    label={"Spending in " + c}
                    value={cash[c]}
                    target={limit}
                    limit
                  />
                )}
              </View>
            );
          })}
          {currencies.map((c) =>
            cash.estimated[c] ? (
              <Text key={c + "estimate"} style={s.note}>
                {money(cash[c] - cash.estimated[c], c)} paid and{" "}
                {money(cash.estimated[c], c)} estimated
              </Text>
            ) : null,
          )}
          {!!cash.missing && (
            <Text style={s.note}>
              * {cash.missing} {cash.missing === 1 ? "meal has" : "meals have"}{" "}
              no price and {cash.missing === 1 ? "isn’t" : "aren’t"} counted.
            </Text>
          )}
          {!!cash.prepaid && (
            <Text style={s.note}>
              {cash.prepaid} {cash.prepaid === 1 ? "meal" : "meals"} prepaid
            </Text>
          )}
        </View>
      </View>

      {!!orders.length && (
        <View style={{ gap: 8 }}>
          <Text style={s.kicker}>Repeat a favourite</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {orders.slice(0, 6).map((o) => (
              <Pressable
                key={o.id}
                accessibilityRole="button"
                accessibilityLabel={"Repeat " + readable(o.title)}
                onPress={() => repeat(o)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  maxWidth: 260,
                  padding: 8,
                  paddingRight: 16,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: color.line,
                  backgroundColor: pressed ? "#F4EAD4" : "#FFFDF6",
                })}
              >
                <MealPhoto photo={o.photo} size={48} placeholder />
                <View style={{ flexShrink: 1 }}>
                  <Text style={s.label} numberOfLines={2}>
                    {readable(o.title)}
                  </Text>
                  <Text style={[s.note, { color: color.green }]}>
                    Add again
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>
          {meals.length
            ? meals.length + (meals.length === 1 ? " meal" : " meals")
            : "Meals"}
        </Text>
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
          <Text style={[s.label, { color: color.paper }]}>Enter manually</Text>
        </Pressable>
      </View>
      {!meals.length && (
        <View style={[s.card, { borderRadius: 18, gap: 4 }]}>
          <Text style={s.number}>No meals yet</Text>
          <Text style={s.note}>Tap the camera to photograph a meal.</Text>
        </View>
      )}
      {meals.map((m) => {
        const names = readable(m.caption || "") || mealTitle(m.items);
        const n = totals(m.items);
        const partial =
          n.energy.known < m.items.length || n.protein.known < m.items.length;
        return (
          <Pressable
            key={m.id}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 10,
              paddingRight: 14,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: color.line,
              backgroundColor: pressed ? "#F4EAD4" : "#FFFDF6",
            })}
            accessibilityRole="button"
            accessibilityLabel={"Open " + names}
            onPress={() => open(m)}
          >
            <MealPhoto photo={m.photo} size={78} placeholder />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.number} numberOfLines={2}>
                {names}
              </Text>
              <Text style={s.note} numberOfLines={1}>
                {listed(m.stall, price(m.purchase))}
              </Text>
              <Text style={[s.label, { color: color.green }]}>
                {amount("energy", n.energy.value)} kcal,{" "}
                {display(n.protein.value)} g protein
              </Text>
              {partial && <Text style={s.note}>Some values are missing</Text>}
            </View>
            <Text style={{ fontSize: 22, color: color.muted }}>›</Text>
          </Pressable>
        );
      })}
    </>
  );
}
