import { type ReactNode, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import {
  amount,
  display,
  type Goals,
  keys,
  listed,
  type Order,
  price,
  readable,
  servings,
  scale,
  totals,
} from "@diary/core";
import { AddPictures, type AddWay } from "../../ui/AddPictures";
import { Icon } from "../../ui/art";
import { Action, color, styles as s } from "../../ui/controls";
import { FoodPicture } from "../../ui/FoodPicture";
import { Handwritten } from "../../ui/Handwritten";
import { Header, HeaderButton, Masthead, onHeader } from "../../ui/Header";
import { GoalBars } from "../../ui/Macros";
import { MealRow } from "../../ui/MealRow";
import { LogAgain } from "../../ui/LogAgain";
import { font } from "../../ui/theme";
import { mealSource, mealTitle } from "../catalogue/model";
import { EnergyPlate } from "./EnergyPlate";
import { averageSodium, type Meal, shift } from "./model";
import { Receipt } from "./Receipt";
import { MoreNutrients, NutrientRows } from "./Summary";
import { isMorning, usualBreakfasts } from "./usual";
import { WeekStrip } from "./WeekStrip";

const inEnglish = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
    ...options,
    timeZone: "UTC",
  });

function Entry({
  meal,
  last,
  open,
}: {
  meal: Meal;
  last: boolean;
  open: () => void;
}) {
  const { energy, protein } = totals(meal.items);
  const name = readable(meal.caption || "") || mealTitle(meal.items);
  return (
    <MealRow
      label={"Open " + name}
      name={name}
      photo={meal.photo}
      packaged={meal.items.length === 1 && !!meal.items[0]!.barcode}
      stall={meal.stall}
      detail={listed(price(meal.purchase), mealSource(meal))}
      value={energy.value === null ? "No data" : amount("energy", energy.value)}
      unit={energy.value === null ? undefined : "kcal"}
      extra={
        protein.value === null
          ? "No protein data"
          : display(protein.value) + " g protein"
      }
      note={
        energy.known < energy.count || protein.known < protein.count
          ? "Some values are missing"
          : undefined
      }
      last={last}
      onPress={open}
    />
  );
}

/** Such as "266 kcal, 85 g". */
function portion(items: Meal["items"]) {
  const { value, known, count } = totals(items).energy;
  return listed(
    value === null
      ? "No calorie data"
      : (known < count ? "At least " : "") + amount("energy", value) + " kcal",
    display(items.reduce((sum, food) => sum + food.amount, 0)) + " g",
  );
}

/** Meals to log again without typing, side by side on a tray. */
function Tray({
  items,
}: {
  items: {
    id: string;
    name: string;
    note: string;
    photo?: string;
    packaged?: boolean;
    again: () => void;
  }[];
}) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 320 * fontScale;
  return (
    <View
      style={{
        flexDirection: stacked ? "column" : "row",
        gap: stacked ? 18 : 6,
        padding: 10,
        borderRadius: 14,
        backgroundColor: color.soft,
      }}
    >
      {items.map(({ id, name, note, photo, packaged, again }) => (
        <View
          key={id}
          style={{
            flex: stacked ? undefined : 1,
            maxWidth: stacked || items.length > 1 ? undefined : 180,
            alignItems: "center",
          }}
        >
          <View style={{ height: 88, justifyContent: "center" }}>
            <FoodPicture
              photo={photo}
              name={name}
              packaged={packaged}
              size={72}
            />
          </View>
          <Text
            numberOfLines={stacked ? undefined : 2}
            style={{
              fontFamily: font.display,
              fontSize: 15,
              lineHeight: 19,
              textAlign: "center",
              color: color.ink,
            }}
          >
            {name}
          </Text>
          <Text
            style={[
              s.note,
              { fontSize: 13, textAlign: "center", marginBottom: 8 },
            ]}
          >
            {note}
          </Text>
          <View style={{ width: "100%", marginTop: "auto" }}>
            <LogAgain name={name} onPress={again} />
          </View>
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
  again,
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
  /** Logs an earlier meal again, after a look at it. */
  again: (meal: Meal) => void;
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
  const { width } = useWindowDimensions();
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
  // Read only when it can be offered, on a morning with nothing logged yet.
  const morning = !meals.length && day === today && isMorning(new Date(), day);
  const breakfasts = useMemo(
    () =>
      morning
        ? usualBreakfasts(
            Array.from({ length: 21 }, (_, i) => mealsOn(shift(day, -i - 1))),
          )
        : [],
    [day, mealsOn, morning],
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
        <Masthead
          title={inEnglish(day, { weekday: "long" })}
          note={inEnglish(day, {
            day: "numeric",
            month: "short",
            ...(day.slice(0, 4) !== today.slice(0, 4)
              ? { year: "numeric" }
              : {}),
          })}
          initial={initial}
          openSettings={openSettings}
        />
        <View
          style={{ marginHorizontal: -16, marginBottom: 14, paddingRight: 6 }}
        >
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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={{ zIndex: 1 }}>
            <EnergyPlate
              energy={values.energy}
              target={target}
              size={Math.min(210, Math.round((width - 32) * 0.573))}
              day={
                day === today
                  ? "Today"
                  : day === shift(today, -1)
                    ? "Yesterday"
                    : "This day"
              }
            />
          </View>
          <View
            style={{ flex: 1, maxWidth: 210, marginLeft: -16, marginRight: -2 }}
          >
            <Receipt energy={values.energy} meals={meals} goals={goals} />
          </View>
        </View>
        {!target && (
          <View style={{ gap: 14, marginTop: 18 }}>
            <Text
              style={[
                onHeader.text,
                { textAlign: "center", fontFamily: font.semi, lineHeight: 23 },
              ]}
            >
              Set a daily goal to fill this plate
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
      </Header>
      <View style={[s.body, { gap: 16, paddingTop: 14 }]}>
        {meals.length > 0 && (
          <GoalBars
            values={values}
            goals={goals}
            sodium={goals.pins.includes("sodium")}
            openSodium={() => toggle(!expanded)}
          />
        )}
        {day !== today && (
          <Action
            kind="light"
            title="Jump to today"
            onPress={() => select(today)}
          />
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
        {meals.length > 0 ? (
          <View>
            <Handwritten
              aside={meals.length + (meals.length === 1 ? " meal" : " meals")}
            >
              What I ate
            </Handwritten>
            {meals.map((m, i) => (
              <Entry
                key={m.id}
                meal={m}
                last={i === meals.length - 1}
                open={() => open(m)}
              />
            ))}
          </View>
        ) : breakfasts.length > 0 ? (
          <View style={{ gap: 12 }}>
            <Handwritten size={32}>My usual breakfast</Handwritten>
            <Tray
              items={breakfasts.map((m) => ({
                id: m.id,
                name: readable(m.caption || "") || mealTitle(m.items),
                note: portion(m.items),
                photo: m.photo,
                packaged: m.items.length === 1 && !!m.items[0]!.barcode,
                again: () => again(m),
              }))}
            />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <Handwritten>
              {day === today ? "Add your first meal today" : "No meals yet"}
            </Handwritten>
            <AddPictures add={add} />
          </View>
        )}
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
          <View style={{ gap: 12, marginTop: 4 }}>
            <Handwritten>My favourites</Handwritten>
            <Tray
              items={orders.slice(0, 3).map((o) => ({
                id: o.id,
                name: readable(o.title),
                note: portion(servings(o).map(scale)),
                photo: o.photo,
                again: () => repeat(o),
              }))}
            />
          </View>
        )}
      </View>
    </>
  );
}
