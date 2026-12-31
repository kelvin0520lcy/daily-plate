import { type ReactNode, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  amount,
  display,
  type Goals,
  keys,
  listed,
  type Order,
  price,
  readable,
  totals,
} from "@diary/core";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import { Header, HeaderButton, Masthead, onHeader } from "../../ui/Header";
import { GoalBars } from "../../ui/Macros";
import { MealPhoto } from "../../ui/MealPhoto";
import { type AddWay, addWays, Arrows } from "../../ui/Navigation";
import { brand, font } from "../../ui/theme";
import { mealSource, mealTitle } from "../catalogue/model";
import { MealRing } from "./MealRing";
import { averageSodium, type Meal, shift } from "./model";
import { Spending } from "./Spending";
import { MoreNutrients, NutrientRows } from "./Summary";
import { WeekStrip } from "./WeekStrip";

const ways: Record<AddWay, string> = {
  photo: "The app names each food and estimates its weight.",
  packaged: "Use the numbers on its nutrition label.",
  type: "Search for a dish or enter your own numbers.",
};

function longDay(day: string, today: string) {
  const date = new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
  if (day === today) return "Today, " + date;
  if (day === shift(today, -1)) return "Yesterday, " + date;
  return (
    new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
      weekday: "long",
      timeZone: "UTC",
    }) +
    ", " +
    date
  );
}

function MealRow({
  meal,
  name,
  lit,
  open,
}: {
  meal: Meal;
  name: string;
  /** Chosen on the ring above. */
  lit: boolean;
  open: () => void;
}) {
  const n = totals(meal.items);
  const partial =
    n.energy.known < meal.items.length || n.protein.known < meal.items.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Open " + name}
      onPress={open}
      style={({ pressed }) => ({
        minHeight: 76,
        marginHorizontal: -10,
        padding: 10,
        borderRadius: 22,
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        backgroundColor: lit || pressed ? color.soft : "transparent",
      })}
    >
      <MealPhoto photo={meal.photo} size={56} placeholder />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[s.number, { fontSize: 16 }]} numberOfLines={2}>
          {name}
        </Text>
        <Text style={s.note} numberOfLines={2}>
          {listed(meal.stall, price(meal.purchase), mealSource(meal))}
        </Text>
        {partial && <Text style={s.note}>Some values are missing</Text>}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={[s.number, { fontFamily: font.display, fontSize: 18 }]}>
          {amount("energy", n.energy.value)}
          {n.energy.value !== null && <Text style={s.note}> kcal</Text>}
        </Text>
        <Text style={s.note}>
          {n.protein.value === null
            ? "No protein data"
            : display(n.protein.value) + " g protein"}
        </Text>
      </View>
    </Pressable>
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
  add,
  editGoals,
  estimateGoals,
  openSettings,
  initial,
  mealsOn,
  goalOn,
  unfinished,
  children,
}: {
  day: string;
  today: string;
  meals: Meal[];
  select: (day: string) => void;
  open: (meal: Meal) => void;
  goals: Goals;
  orders: Order[];
  repeat: (order: Order) => void;
  add: (way: AddWay) => void;
  editGoals: () => void;
  estimateGoals: () => void;
  openSettings: () => void;
  /** First letter of the signed-in name. */
  initial?: string;
  mealsOn: (day: string) => Meal[];
  goalOn: (day: string) => number | undefined;
  /** A meal to go on with. It comes before the day's numbers. */
  unfinished?: ReactNode;
  /** Notices about the diary itself, such as a sync that needs a look. */
  children?: ReactNode;
}) {
  const [chosen, choose] = useState<string>();
  const [expanded, toggle] = useState(false);
  const sodiumWeek = useMemo(
    () =>
      averageSodium([
        // Today isn't over, so it would pull the average down.
        day === today ? mealsOn(shift(day, -7)) : meals,
        ...[1, 2, 3, 4, 5, 6].map((back) => mealsOn(shift(day, -back))),
      ]),
    [day, today, meals, mealsOn],
  );
  const values = useMemo(() => totals(meals.flatMap((m) => m.items)), [meals]);
  const names = useMemo(
    () =>
      new Map(
        meals.map((m) => [
          m.id,
          readable(m.caption || "") || mealTitle(m.items),
        ]),
      ),
    [meals],
  );
  const target = goals.targets.energy;
  // Sodium already has a place in the header.
  const shown = keys.filter(
    (k, i) =>
      i > 1 &&
      (expanded ||
        (k !== "sodium" && goals.pins.includes(k) && values[k].known > 0)),
  );
  return (
    <>
      <Header>
        <Masthead initial={initial} openSettings={openSettings} />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginTop: 4,
          }}
        >
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[onHeader.text, { flex: 1, fontFamily: font.semi }]}
          >
            {longDay(day, today)}
          </Text>
          <Arrows
            name="day"
            tint={brand.white}
            fill="transparent"
            previous={() => select(shift(day, -1))}
            next={day < today ? () => select(shift(day, 1)) : undefined}
          />
        </View>
        <View style={{ marginHorizontal: -6, marginBottom: 10 }}>
          <WeekStrip
            day={day}
            today={today}
            meals={meals}
            mealsOn={mealsOn}
            goalOn={goalOn}
            select={select}
          />
        </View>
        {!!unfinished && <View style={{ marginBottom: 14 }}>{unfinished}</View>}
        <MealRing
          meals={meals}
          names={names}
          target={target}
          title={
            day === today
              ? "Today"
              : day === shift(today, -1)
                ? "Yesterday"
                : "This day"
          }
          selected={chosen}
          select={choose}
        />
        {!target && (
          <View style={{ gap: 14, marginTop: 14 }}>
            <Text
              style={[
                onHeader.text,
                { textAlign: "center", fontFamily: font.semi, lineHeight: 23 },
              ]}
            >
              Set a daily goal to fill this ring
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <View style={{ flexGrow: 1 }}>
                <HeaderButton
                  bright={!unfinished}
                  title="Estimate it for me"
                  onPress={estimateGoals}
                />
              </View>
              <View style={{ flexGrow: 1 }}>
                <HeaderButton
                  title="Set it myself"
                  label="Set a goal"
                  onPress={editGoals}
                />
              </View>
            </View>
          </View>
        )}
        {meals.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <GoalBars
              values={values}
              goals={goals}
              sodium={goals.pins.includes("sodium")}
              openSodium={() => toggle(!expanded)}
            />
          </View>
        )}
      </Header>
      <View style={[s.body, { gap: 14 }]}>
        {day !== today && (
          <Pressable
            accessibilityRole="button"
            onPress={() => select(today)}
            style={({ pressed }) => ({
              alignSelf: "center",
              minHeight: 48,
              justifyContent: "center",
              paddingHorizontal: 20,
              borderRadius: 24,
              backgroundColor: pressed ? color.pressed : color.soft,
            })}
          >
            <Text style={[s.label, { color: color.green }]}>Jump to today</Text>
          </Pressable>
        )}
        {children}
        {expanded && meals.length > 0 && (
          <View style={{ gap: 12 }}>
            <Text style={s.heading}>All nutrients</Text>
            <NutrientRows
              shown={shown}
              values={values}
              goals={goals}
              sodiumWeek={sodiumWeek}
            />
            <Text style={s.note}>
              Daily adult guides from HealthHub Singapore and WHO. Limits are
              ceilings. A dash means no data. Your goals take priority. Set
              personal targets in Edit goals.
            </Text>
            <MoreNutrients open toggle={() => toggle(false)} />
          </View>
        )}
        <View style={{ gap: 4 }}>
          <Text style={s.heading}>
            {meals.length
              ? meals.length + (meals.length === 1 ? " meal" : " meals")
              : day === today
                ? "Add your first meal today"
                : "No meals yet"}
          </Text>
          <Spending meals={meals} goals={goals} />
          {meals.map((m) => (
            <MealRow
              key={m.id}
              meal={m}
              name={names.get(m.id)!}
              lit={m.id === chosen}
              open={() => open(m)}
            />
          ))}
          {!meals.length &&
            addWays.map(({ way, title, icon }, i) => (
              <Pressable
                key={way}
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityHint={ways[way]}
                onPress={() => add(way)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  paddingVertical: 13,
                  borderTopWidth: i ? 1 : 0,
                  borderColor: color.line,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <View
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: i ? color.soft : color.green,
                  }}
                >
                  <Icon name={icon} tint={i ? color.green : color.paper} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.number, { fontSize: 16 }]}>{title}</Text>
                  <Text style={s.note}>{ways[way]}</Text>
                </View>
              </Pressable>
            ))}
        </View>
        {!expanded && meals.length > 0 && (
          <View style={{ gap: 6 }}>
            {shown.length > 0 && (
              <NutrientRows shown={shown} values={values} goals={goals} />
            )}
            <MoreNutrients open={false} toggle={() => toggle(true)} />
          </View>
        )}
        {!!target && (
          <Pressable
            accessibilityRole="button"
            onPress={editGoals}
            style={{
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={[s.label, { color: color.green }]}>Edit goals</Text>
            <Icon name="Next" tint={color.green} size={20} />
          </Pressable>
        )}
        {!!orders.length && (
          <View style={{ gap: 10 }}>
            <Text style={s.heading}>Repeat a favourite</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -20 }}
              contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}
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
                    paddingRight: 18,
                    borderRadius: 24,
                    backgroundColor: pressed ? color.pressed : color.soft,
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
      </View>
    </>
  );
}
