import { useState } from "react";
import { Pressable, View, Text } from "react-native";
import { readable, type Food, display, scale, amount } from "@diary/core";
import { BringIntoView } from "../../ui/BringIntoView";
import { styles as s, Field, Action } from "../../ui/controls";
import { color, font } from "../../ui/theme";
import { dish, servingLabel } from "./dishes";
import {
  correctQuery,
  manualDishes,
  isNamed,
  plainName,
  search,
  shortName,
  malaysianServing,
  origin,
} from "./model";
/** Dishes by the serving, everything else per 100 g. */
function serving(food: Food) {
  const known = dish(food);
  const { energy, protein } = known ? scale(food).scaled : food.values;
  return (
    (known ? servingLabel(known.unit, 1) + ", " + known.grams : "100") +
    " g has " +
    amount("energy", energy ?? null) +
    " kcal and " +
    display(protein ?? null) +
    " g protein"
  );
}
/** Foods and dishes that fit what was typed, ready to tap. */
export function FoodMatches({
  query,
  personal,
  choose,
  expand,
  none,
}: {
  query: string;
  personal: Food[];
  choose: (food: Food) => void;
  /** Without it a dish is used whole. */
  expand?: (foods: Food[], name: string) => void;
  none: string;
}) {
  const term = correctQuery(query);
  const matches = search(term);
  const dishes = manualDishes(term);
  const wanted = query.trim().toLowerCase();
  const saved = personal
    .filter((f) => f.name.toLowerCase().includes(wanted))
    .slice(0, 4);
  // "Banana" means the fruit before a dish made with it.
  const first = dishes.some((food) => isNamed(food, term))
    ? undefined
    : matches.find((food) => isNamed(food, term));
  const ingredient = (food: Food) => (
    <Pressable
      key={food.source?.id ?? food.name}
      accessibilityRole="button"
      onPress={() => {
        choose(food);
      }}
      style={s.rule}
    >
      <Text style={s.label}>{shortName(food)}</Text>
      <Text style={s.note}>{origin(food)}</Text>
      <Text style={s.note}>{serving(food)}</Text>
    </Pressable>
  );
  return (
    <>
      {term !== query && (
        <Text style={s.note}>Showing results for “{term}”.</Text>
      )}
      {saved.map((f, i) => (
        <Pressable
          key={i}
          style={s.rule}
          accessibilityRole="button"
          accessibilityLabel={"Use saved " + readable(f.name)}
          onPress={() => {
            choose(f);
          }}
        >
          <Text style={s.label}>{readable(f.name)}</Text>
          <Text style={s.note}>Saved ingredient, {f.amount} g</Text>
        </Pressable>
      ))}
      {first && ingredient(first)}
      {dishes.length > 0 && (
        <Text style={s.note}>
          Regional servings. Adjust the grams to your plate.
        </Text>
      )}
      {dishes.map((food) => {
        const portion = scale(food).scaled;
        return (
          <Pressable
            key={food.name}
            accessibilityRole="button"
            accessibilityLabel={"Use " + food.name}
            style={s.rule}
            onPress={() => {
              if (food.ingredients && expand)
                expand(
                  food.ingredients,
                  food.name.replace(/ \(recipe estimate\)$/, ""),
                );
              else choose(food);
            }}
          >
            <Text style={s.label}>{plainName(food)}</Text>
            {/* Two entries can share a name, so what differs comes next. */}
            <Text
              style={[s.note, { fontFamily: font.bold, color: color.green }]}
            >
              {food.ingredients
                ? expand
                  ? "Recipe you can edit"
                  : "Our recipe"
                : food.name.endsWith(" (SG study)")
                  ? "One measured sample, Singapore study"
                  : origin(food)}
            </Text>
            {food.ingredients ? (
              <>
                <Text style={s.text}>
                  {food.ingredients
                    .map((f) => plainName(f) + " " + display(f.amount) + " g")
                    .join(", ")}
                </Text>
                <Text style={s.note}>
                  {food.note} Portion: {food.weightSource}.
                </Text>
              </>
            ) : (
              food.name.endsWith(" (MyFCD)") && (
                <Text style={s.note}>
                  {malaysianServing(food.name.slice(0, -" (MyFCD)".length))}
                </Text>
              )
            )}
            <Text style={s.note}>
              {food.amount} g has {amount("energy", portion.energy ?? null)}{" "}
              kcal, {display(portion.protein ?? null)} g protein and{" "}
              {amount("sodium", portion.sodium ?? null)} mg sodium
            </Text>
          </Pressable>
        );
      })}
      {matches.filter((food) => food !== first).map(ingredient)}
      {!matches.length && !dishes.length && !saved.length && (
        <Text style={s.note}>{none}</Text>
      )}
    </>
  );
}
export function SearchFoods({
  choose,
  expand,
  personal,
  start = false,
}: {
  personal: Food[];
  choose: (food: Food) => void;
  expand: (foods: Food[], name: string) => void;
  /** Opens at once, when that is what was asked for. */
  start?: boolean;
}) {
  const [query, setQuery] = useState(start ? "" : undefined);
  if (query === undefined)
    return (
      <Action kind="light" title="Find a food" onPress={() => setQuery("")} />
    );
  return (
    <BringIntoView when={!!query.trim()}>
      <View style={s.row}>
        <Field
          title="Search foods and dishes"
          value={query}
          placeholder="e.g. chicken breast or mee rebus"
          change={setQuery}
        />
      </View>
      <FoodMatches
        query={query}
        personal={personal}
        none="No match. Enter your own label below."
        choose={(food) => {
          choose(food);
          setQuery(undefined);
        }}
        expand={(foods, name) => {
          expand(foods, name);
          setQuery(undefined);
        }}
      />
      <Action
        title="Close search"
        kind="light"
        onPress={() => setQuery(undefined)}
      />
    </BringIntoView>
  );
}
