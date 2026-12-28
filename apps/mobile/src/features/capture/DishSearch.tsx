import type { Order } from "@diary/core";
import { View, Text } from "react-native";
import { Action, Field, styles as s } from "../../ui/controls";
import { estimate, menu } from "./estimate";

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
  // When replacing a scan, show only explicit matches. A partial catalogue
  // search can silently substitute the first food that contains a substring.
  const candidates = term
    ? [
        ...new Set([
          ...(!replaceScan ? [query.trim()] : []),
          ...orders.map((o) => o.title),
          ...menu,
        ]),
      ]
        .filter(
          (n) => n.toLowerCase().includes(term) && estimate(n, orders).length,
        )
        .slice(0, 5)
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
