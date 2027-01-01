import { Pressable, Text, View } from "react-native";
import {
  amount,
  display,
  kindNames,
  listed,
  mainMeals,
  mealKinds,
  type MealKind,
  price,
  readable,
  totals,
} from "@diary/core";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import { MealRow } from "../../ui/MealRow";
import { font } from "../../ui/theme";
import { mealSource, mealTitle } from "../catalogue/model";
import { energyOf, inOrder, listedAs, type Meal, weightOf } from "./model";

const nameOf = (meal: Meal) =>
  readable(meal.caption || "") || mealTitle(meal.items);

function Entry({
  meal,
  last,
  twin,
  open,
}: {
  meal: Meal;
  last: boolean;
  /** Another meal of the day has this name, so the weight tells them apart. */
  twin: boolean;
  open: () => void;
}) {
  const { energy, protein } = totals(meal.items);
  const name = nameOf(meal);
  const weight = twin && weightOf(meal);
  return (
    <MealRow
      label={"Open " + listed(name, weight)}
      name={name}
      photo={meal.photo}
      packaged={meal.items.length === 1 && !!meal.items[0]!.barcode}
      stall={meal.stall}
      detail={listed(weight, price(meal.purchase), mealSource(meal))}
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

function Name({ kind }: { kind: MealKind }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {/* The same colour as in the chart on Progress. */}
      <View
        style={{
          width: 12,
          height: 12,
          borderRadius: 2,
          backgroundColor: color.kinds[kind],
        }}
      />
      <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }}>
        {kind === "snack" ? "Snacks" : kindNames[kind]}
      </Text>
    </View>
  );
}

/**
 * The day's meals under breakfast, lunch and dinner, which are always there,
 * and under anything else that was logged.
 */
export function MealList({
  meals,
  open,
  add,
}: {
  meals: Meal[];
  open: (meal: Meal) => void;
  add: (kind: MealKind) => void;
}) {
  const names = meals.map(nameOf);
  const groups = mealKinds
    .map((kind) => ({
      kind,
      meals: inOrder(meals).filter((m) => listedAs(m) === kind),
    }))
    .filter((g) => g.meals.length > 0 || mainMeals.includes(g.kind));
  return (
    <View>
      {groups.map(({ kind, meals: eaten }, i) => {
        const line = {
          borderTopWidth: i ? 1 : 0,
          borderColor: color.line,
        };
        if (!eaten.length)
          return (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityLabel={kindNames[kind] + ", not recorded"}
              accessibilityHint={"Adds " + kind + "."}
              onPress={() => add(kind)}
              style={({ pressed }) => ({
                ...line,
                minHeight: 52,
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                alignContent: "center",
                columnGap: 10,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Name kind={kind} />
              <Text style={[s.note, { marginLeft: "auto" }]}>Not recorded</Text>
              <Icon name="Add" tint={color.green} size={20} />
            </Pressable>
          );
        return (
          <View key={kind} style={{ ...line, paddingTop: 12 }}>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                columnGap: 10,
              }}
            >
              <Name kind={kind} />
              {eaten.length > 1 && (
                <Text style={s.note}>
                  {energyOf(eaten.flatMap((m) => m.items))}
                </Text>
              )}
            </View>
            {eaten.map((m, at) => (
              <Entry
                key={m.id}
                meal={m}
                twin={names.filter((n) => n === nameOf(m)).length > 1}
                last={at === eaten.length - 1}
                open={() => open(m)}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}
