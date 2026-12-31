import { readable, type Order } from "@diary/core";
import { useState } from "react";
import { View, Text } from "react-native";
import { BringIntoView } from "../../../ui/BringIntoView";
import { Action, Field, styles as s } from "../../../ui/controls";
import {
  correctQuery,
  dishKey,
  dish,
  matchingNames,
  search,
  shortName,
  exactIngredient,
} from "../../catalogue/model";

export function DishSearch({
  query,
  change,
  select,
  orders,
  replaceScan,
  title = "Change dish",
}: {
  query: string;
  change: (v: string) => void;
  select: (dish: string) => void;
  orders: Order[];
  replaceScan: boolean;
  title?: string;
}) {
  // A name filled in by the scan must not move the page.
  const [typed, setTyped] = useState(false);
  const term = query.trim().toLowerCase();
  const exact = term ? dishChoices(term, orders, replaceScan) : [];
  const candidates =
    term && !exact.length
      ? dishChoices(correctQuery(term), orders, replaceScan)
      : exact;
  return (
    <BringIntoView when={typed && !!term}>
      <View style={s.row}>
        <Field
          title={title}
          value={query}
          change={(value) => {
            setTyped(true);
            change(value);
          }}
          placeholder="Chicken rice, nasi lemak…"
        />
      </View>
      {!!term && replaceScan && (
        <Text style={s.note}>
          {candidates.length
            ? "Choose a saved meal or recipe to replace these ingredients. No new scan needed."
            : "No local recipe found. Try another name or enter manually."}
        </Text>
      )}
      {!!candidates.length && (
        <View style={[s.row, { gap: 8 }]}>
          {candidates.map((n) => (
            <Action
              key={n}
              title={readable(n)}
              kind="light"
              onPress={() => select(n)}
            />
          ))}
        </View>
      )}
    </BringIntoView>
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
  const choices = new Map<string, string>();
  for (const name of matchingNames(term)) {
    const key = dishKey(name);
    if (name === term || !choices.has(key)) choices.set(key, name);
  }
  for (const name of choices.values()) add(name);
  for (const food of search(term)) {
    // A plain ingredient cannot stand in for the whole scanned plate.
    if (!replaceScan || dish(food)) {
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
