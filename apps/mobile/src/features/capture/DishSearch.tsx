import type { Order } from "@diary/core";
import { View, Text } from "react-native";
import { Action, Field, styles as s } from "../../ui/controls";
import { menu } from "./estimate";
import { search, shortName, exactIngredient } from "../catalogue/model";

export function DishSearch({
  query,
  change,
  select,
  orders,
  replaceScan,
}: {
  query: string;
  change: (v: string) => void;
  select: (dish: string) => void;
  orders: Order[];
  replaceScan: boolean;
}) {
  const term = query.trim().toLowerCase();
  // A substring is a search term, never a food identity. The selected
  // name must resolve back to the same ingredient, including preparation.
  const recipes = [...orders.map((o) => o.title), ...menu];
  const candidates = term
    ? [
        ...new Set([
          ...recipes.filter((n) => n.toLowerCase().includes(term)),
          ...(!replaceScan
            ? search(term).map((food) => {
                const title = shortName(food);
                return exactIngredient(title)?.source?.id === food.source?.id
                  ? title
                  : food.name;
              })
            : []),
        ]),
      ].slice(0, 6)
    : [];
  return (
    <>
      <View style={s.row}>
        <Field
          title="Change dish"
          value={query}
          change={change}
          placeholder="Chicken rice, nasi lemak…"
        />
      </View>
      {!!term && replaceScan && (
        <Text style={s.note}>
          {candidates.length
            ? "Choose a saved meal or recipe to replace this estimate and its pins. No new scan needed."
            : "No local recipe found. Try another name or enter manually."}
        </Text>
      )}
      {!!candidates.length && (
        <View style={s.row}>
          {candidates.map((n) => (
            <Action key={n} title={n} kind="light" onPress={() => select(n)} />
          ))}
        </View>
      )}
    </>
  );
}
