import { useState } from "react";
import { Pressable, View, Text } from "react-native";
import { readable, type Food, display, scale, amount } from "@diary/core";
import { styles as s, Field, Action } from "../../ui/controls";
import {
  correctQuery,
  manualDishes,
  search,
  shortName,
  malaysianServing,
} from "./model";
export function SearchFoods({
  choose,
  expand,
  personal,
}: {
  personal: Food[];
  choose: (food: Food) => void;
  expand: (foods: Food[]) => void;
}) {
  const [query, setQuery] = useState<string>();
  if (query === undefined)
    return (
      <Action kind="light" title="Find a food" onPress={() => setQuery("")} />
    );
  const term = correctQuery(query);
  const matches = search(term);
  const dishes = manualDishes(term);
  const saved = personal
    .filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 4);
  return (
    <>
      <View style={s.row}>
        <Field
          title="Search foods and dishes"
          value={query}
          placeholder="e.g. chicken breast or mee rebus"
          change={setQuery}
        />
      </View>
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
            setQuery(undefined);
          }}
        >
          <Text style={s.label}>{readable(f.name)}</Text>
          <Text style={s.note}>Saved ingredient, {f.amount} g</Text>
        </Pressable>
      ))}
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
              if (food.ingredients) expand(food.ingredients);
              else choose(food);
              setQuery(undefined);
            }}
          >
            <Text style={s.label}>{food.name}</Text>
            {food.ingredients ? (
              <>
                <Text style={s.note}>
                  {food.weightSource}. You can edit each ingredient.
                </Text>
                <Text style={s.text}>
                  {food.ingredients
                    .map((f) => shortName(f) + " " + display(f.amount) + " g")
                    .join(", ")}
                </Text>
                <Text style={s.note}>{food.note}</Text>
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
      {matches.length > 0 && (
        <Text style={s.note}>
          Per 100 g, from USDA FoodData Central (SR Legacy)
        </Text>
      )}
      {matches.slice(0, 5).map((food) => (
        <Pressable
          key={food.source!.id}
          accessibilityRole="button"
          onPress={() => {
            choose(food);
            setQuery(undefined);
          }}
          style={s.rule}
        >
          <Text style={s.label}>{food.name}</Text>
          <Text style={s.note}>
            {food.values.energy} kcal, {food.values.protein} g protein
          </Text>
        </Pressable>
      ))}
      {!matches.length && !dishes.length && !saved.length && (
        <Text style={s.note}>No match. Enter your own label below.</Text>
      )}
      <Action
        title="Close search"
        kind="light"
        onPress={() => setQuery(undefined)}
      />
    </>
  );
}
