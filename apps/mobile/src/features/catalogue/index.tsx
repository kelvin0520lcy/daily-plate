import { useState } from "react";
import { Pressable, View, Text } from "react-native";
import { type Food, display, scale } from "@diary/core";
import { styles as s, Field, Action } from "../../ui/controls";
import { manualDishes, search } from "./model";
export function SearchFoods({
  choose,
  personal,
}: {
  personal: Food[];
  choose: (food: Food) => void;
}) {
  const [query, setQuery] = useState<string>();
  if (query === undefined)
    return (
      <Action kind="light" title="Find a food" onPress={() => setQuery("")} />
    );
  const matches = search(query);
  const dishes = manualDishes(query);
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
      {saved.map((f, i) => (
        <Pressable
          key={i}
          style={s.rule}
          accessibilityRole="button"
          accessibilityLabel={"Use saved " + f.name}
          onPress={() => {
            choose(f);
            setQuery(undefined);
          }}
        >
          <Text style={s.label}>{f.name}</Text>
          <Text style={s.note}>Saved ingredient · {f.amount} g</Text>
        </Pressable>
      ))}
      {dishes.length > 0 && (
        <Text style={s.note}>
          Regional servings · adjust the grams to your plate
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
              choose(food);
              setQuery(undefined);
            }}
          >
            <Text style={s.label}>{food.name}</Text>
            {food.name.endsWith(" · recipe estimate") && (
              <Text style={s.note}>
                Typical ingredients. Broth, seasoning or toppings may be
                missing.
              </Text>
            )}
            <Text style={s.note}>
              {food.amount} g · {display(portion.energy ?? null)} kcal ·{" "}
              {display(portion.protein ?? null)} g protein ·{" "}
              {display(portion.sodium ?? null)} mg sodium
            </Text>
          </Pressable>
        );
      })}
      {matches.length > 0 && (
        <Text style={s.note}>
          USDA FoodData Central · SR Legacy · per 100 g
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
            {food.values.energy} kcal · {food.values.protein} g protein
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
