import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  dayName,
  type Food,
  kindNames,
  listed,
  type MealKind,
  shift,
} from "@diary/core";
import { BringIntoView } from "../../ui/BringIntoView";
import { Action, color, Field, styles as s } from "../../ui/controls";
import { Icon } from "../../ui/art";
import { FoodPicture } from "../../ui/FoodPicture";
import { Handwritten } from "../../ui/Handwritten";
import { FoodMatches } from "../catalogue";
import { fits, fitting, namesOf } from "../catalogue/model";
import { addRecipe, type Draft, foodInput, startDraft } from "./draft";
import { type Remembered, remembering } from "./memory";
import { energyOf, type Meal } from "./model";
import { nameOf, usualMeals } from "./usual";

/** How far back a dish still counts as usual. */
const lookBack = 42;

function Dish({
  meal,
  today,
  onPress,
}: {
  meal: Meal;
  today: string;
  onPress: () => void;
}) {
  const name = nameOf(meal);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"I had " + name}
      accessibilityHint="Asks for the portion before saving."
      onPress={onPress}
      style={({ pressed }) => [
        s.rule,
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 8,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <FoodPicture
        name={name}
        packaged={meal.items.length === 1 && !!meal.items[0]!.barcode}
        size={46}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.number}>{name}</Text>
        <Text style={s.note}>
          {listed(dayName(meal.day, today), energyOf(meal.items), meal.stall)}
        </Text>
      </View>
      <Icon name="Next" tint={color.muted} size={20} />
    </Pressable>
  );
}

/** Finds the dish of a meal that has no photo. Its portion is asked next. */
export function FromMemory({
  blank,
  kind,
  asked = "",
  today,
  mealsOn,
  personal,
  uuid,
  choose,
  type,
}: {
  /** A new meal on the right day, with its currency. */
  blank: Draft;
  kind?: MealKind;
  /** What was typed here before. */
  asked?: string;
  today: string;
  mealsOn: (day: string) => Meal[];
  personal: Food[];
  uuid: () => string;
  choose: (draft: Draft, query: string, start: Remembered) => void;
  /** Opens the form, for a dish that isn't listed. */
  type: () => void;
}) {
  const [query, setQuery] = useState(asked);
  const usual = useMemo(
    () =>
      usualMeals(
        Array.from({ length: lookBack }, (_, i) => mealsOn(shift(today, -i))),
        kind,
      ),
    [kind, mealsOn, today],
  );
  const wanted = query.trim();
  const fit = fitting(wanted);
  const shown = wanted
    ? usual
        .map((meal) => ({ meal, level: fit(namesOf(nameOf(meal))) }))
        .filter(({ level }) => level !== fits.none)
        .sort((a, b) => a.level - b.level)
        .map(({ meal }) => meal)
    : usual;
  const pick = (found: Draft, before = false) => {
    const { draft, start } = remembering(found, before);
    choose(draft, query, { ...start, before });
  };
  return (
    <>
      <Handwritten>
        {kind && kind !== "other"
          ? "What did you have for " +
            (kind === "snack" ? "a snack" : kindNames[kind].toLowerCase()) +
            "?"
          : "What did you have?"}
      </Handwritten>
      <BringIntoView when={!!wanted}>
        <View style={s.row}>
          <Field
            title="Search dishes"
            placeholder="e.g. chicken katsu curry"
            value={query}
            change={setQuery}
          />
        </View>
        {shown.length > 0 && (
          <View>
            <Text style={s.kicker}>Your usual dishes</Text>
            {shown.slice(0, wanted ? 3 : 6).map((meal) => (
              <Dish
                key={meal.id}
                meal={meal}
                today={today}
                onPress={() =>
                  pick(
                    {
                      ...startDraft(blank.day, uuid, meal, true),
                      // The photo shows another day's plate.
                      photo: undefined,
                      labels: undefined,
                      kind: blank.kind,
                    },
                    true,
                  )
                }
              />
            ))}
          </View>
        )}
        {wanted ? (
          <FoodMatches
            query={query}
            personal={personal}
            none={
              shown.length
                ? "Nothing else by this name."
                : "No match. Try another name, or enter its parts yourself."
            }
            choose={(food) => pick({ ...blank, inputs: [foodInput(food)] })}
            expand={(foods, name) => pick(addRecipe(blank, 0, foods, name))}
          />
        ) : (
          !shown.length && (
            <Text style={s.note}>
              Dishes you log will be listed here. Search for one to start.
            </Text>
          )
        )}
      </BringIntoView>
      <Action kind="light" title="Enter it myself" onPress={type} />
    </>
  );
}
