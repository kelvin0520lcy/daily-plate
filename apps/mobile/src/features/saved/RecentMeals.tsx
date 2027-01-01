import type { ReactNode } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import {
  amount,
  dayName,
  display,
  listed,
  localDay,
  price,
  readable,
  totals,
} from "@diary/core";
import type { Meal } from "../diary/model";
import { mealSource, mealTitle, shortName } from "../catalogue/model";
import { color, styles as s } from "../../ui/controls";
import { FoodPicture } from "../../ui/FoodPicture";
import { Handwritten } from "../../ui/Handwritten";
import { font } from "../../ui/theme";

// Repeat copies differ in ID and paid date. Keep different portions, vendors
// and prices separate and retain the established photo gallery.
export function distinctMeals(meals: Meal[]) {
  const seen = new Set<string>();
  return [...meals]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((m) => {
      if (m.photo) return true;
      const p = m.purchase;
      const key = JSON.stringify([
        m.items,
        m.stall,
        p?.kind === "paid" ? [p.kind, p.currency, p.cents] : p,
      ]);
      if (seen.has(key)) return false;
      seen.add(key);
      return seen.size <= 12;
    });
}
/** One earlier meal. The whole tile opens it for a check. */
function Tile({
  meal: m,
  today,
  wide,
  onPress,
}: {
  meal: Meal;
  today: string;
  /** Alone on its row, for large letters. */
  wide: boolean;
  onPress: () => void;
}) {
  const title = readable(m.caption || "") || mealTitle(m.items);
  const { energy, protein } = totals(m.items);
  const partial = [energy, protein].some(
    (v) => v.known > 0 && v.known < v.count,
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Log again, " + title}
      accessibilityHint={
        listed(
          dayName(m.day, today),
          energy.value !== null && amount("energy", energy.value) + " kcal",
          protein.value !== null && display(protein.value) + " g protein",
          partial && "some values missing",
        ) + ". Opens it for a check before saving."
      }
      onPress={onPress}
      style={({ pressed }) => ({
        width: wide ? "100%" : "48.4%",
        flexGrow: wide ? 1 : 0,
        padding: 10,
        borderRadius: 12,
        backgroundColor: color.soft,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{ height: 96, alignItems: "center", justifyContent: "center" }}
      >
        <FoodPicture
          photo={m.photo}
          name={title}
          packaged={m.items.length === 1 && !!m.items[0]!.barcode}
          size={80}
        />
      </View>
      <Text
        style={{
          fontFamily: font.display,
          fontSize: 16,
          lineHeight: 20,
          color: color.ink,
        }}
      >
        {title}
      </Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          columnGap: 8,
          marginTop: 3,
        }}
      >
        <Text style={[s.number, { fontFamily: font.heavy }]}>
          {energy.value === null
            ? "No data"
            : (energy.known < energy.count ? "At least " : "") +
              amount("energy", energy.value)}
          {energy.value !== null && (
            <Text style={{ fontFamily: font.text, fontSize: 14 }}> kcal</Text>
          )}
        </Text>
        <Text style={[s.label, { fontSize: 14 }]}>{price(m.purchase)}</Text>
      </View>
      <Text style={[s.note, { fontSize: 13, lineHeight: 18 }]}>
        {listed(
          dayName(m.day, today),
          m.stall,
          mealSource(m),
          display(m.items.reduce((sum, food) => sum + food.amount, 0)) + " g",
        )}
      </Text>
      {!!m.caption && m.items.length > 1 && !m.photo && (
        <Text
          numberOfLines={2}
          style={[s.note, { fontSize: 13, lineHeight: 18 }]}
        >
          {m.items.map(shortName).join(", ")}
        </Text>
      )}
      {partial && (
        <Text style={[s.note, { fontSize: 13, lineHeight: 18 }]}>
          Some values are missing
        </Text>
      )}
      <View style={{ flexGrow: 1, minHeight: 8 }} />
      <View
        style={{
          minHeight: 44,
          borderRadius: 10,
          borderWidth: 1.5,
          borderColor: color.edge,
          backgroundColor: color.paper,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.ink }}>
          Log again
        </Text>
      </View>
    </Pressable>
  );
}

export function RecentMeals({
  meals,
  aside,
  reuse,
}: {
  meals: Meal[];
  aside?: ReactNode;
  reuse: (meal: Meal) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const today = localDay(new Date());
  return (
    <View style={{ gap: 12 }}>
      <Handwritten aside={aside}>Eaten recently</Handwritten>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: 11,
        }}
      >
        {meals.map((m) => (
          <Tile
            key={m.id}
            meal={m}
            today={today}
            wide={width < 300 * fontScale}
            onPress={() => reuse(m)}
          />
        ))}
      </View>
    </View>
  );
}
