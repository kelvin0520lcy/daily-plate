import type { Order } from "@diary/core";
import { View, Text } from "react-native";
import { Action, Field, styles as s } from "../../ui/controls";
import { malaysianFood } from "./malaysian";
import { studyName } from "./study";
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
  const candidates = term ? dishChoices(term, orders, replaceScan) : [];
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
        <View style={[s.row, { gap: 8 }]}>
          {candidates.map((n) => (
            <Action key={n} title={n} kind="light" onPress={() => select(n)} />
          ))}
        </View>
      )}
    </>
  );
}

// Only show preparation names that resolve back to the same catalogue entry.
// The same dish can occur in the user's library, recipes and ingredients.
export function dishChoices(
  term: string,
  orders: Order[],
  replaceScan: boolean,
) {
  const names = new Map<string, string>();
  const add = (title: string) => {
    const key = title.trim().toLowerCase();
    if (!names.has(key)) names.set(key, title);
  };
  for (const { title } of orders)
    if (title.toLowerCase().includes(term)) add(title);
  // Keep exact spellings selectable without filling the list with synonyms.
  const seen = new Set<string>();
  for (const name of menu) {
    if (!name.includes(term)) continue;
    const group = studyName(name) ?? malaysianFood(name)?.name ?? name;
    if (seen.has(group) && name !== term) continue;
    seen.add(group);
    add(name);
  }
  if (!replaceScan) {
    for (const food of search(term)) {
      const title = shortName(food);
      add(
        exactIngredient(title)?.source?.id === food.source?.id
          ? title
          : food.name,
      );
    }
  }
  return [...names.values()]
    .sort(
      (a, b) =>
        Number(b.toLowerCase() === term) - Number(a.toLowerCase() === term),
    )
    .slice(0, 6);
}
