import { Image, Pressable, ScrollView, Text, View } from "react-native";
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
import { mealTitle } from "../catalogue/model";
import { color, styles as s } from "../../ui/controls";
import { Plate } from "../../ui/art";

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
export function RecentMeals({
  meals,
  reuse,
}: {
  meals: Meal[];
  reuse: (meal: Meal) => void;
}) {
  const today = localDay(new Date());
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.kicker}>Eat it again</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10 }}
        keyboardShouldPersistTaps="handled"
      >
        {meals.map((m) => {
          const title = readable(m.caption || "") || mealTitle(m.items);
          const n = totals(m.items);
          const summary = listed(
            n.energy.value !== null &&
              amount("energy", n.energy.value) + " kcal",
            n.protein.value !== null && display(n.protein.value) + " g protein",
          );
          const partial = [n.energy, n.protein].some(
            (v) => v.known > 0 && v.known < v.count,
          );
          return (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={
                (m.photo ? "Repeat photo " : "Repeat recent ") + title
              }
              accessibilityHint={
                listed(
                  dayName(m.day, today),
                  summary,
                  partial && "some values missing",
                ) + ". Opens review before saving."
              }
              onPress={() => reuse(m)}
              style={({ pressed }) => [
                {
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: color.line,
                  width: 176,
                  overflow: "hidden",
                  backgroundColor: pressed ? "#F4EAD4" : "#FFFDF6",
                },
              ]}
            >
              {m.photo ? (
                <Image
                  accessibilityLabel="Saved meal photo"
                  source={{ uri: "data:image/jpeg;base64," + m.photo }}
                  style={{ width: "100%", height: 116 }}
                />
              ) : (
                <View
                  style={{
                    height: 116,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#F4E9D3",
                  }}
                >
                  <Plate size={84} />
                </View>
              )}
              <View style={{ padding: 12, gap: 3 }}>
                <Text style={[s.label, { fontSize: 16 }]} numberOfLines={2}>
                  {title}
                </Text>
                <Text style={s.note} numberOfLines={1}>
                  {listed(m.stall, dayName(m.day, today))}
                </Text>
                {n.energy.value !== null && (
                  <Text style={[s.number, { color: color.green }]}>
                    {amount("energy", n.energy.value)} kcal
                  </Text>
                )}
                {n.protein.value !== null && (
                  <Text style={s.label}>
                    {display(n.protein.value)} g protein
                  </Text>
                )}
                {partial && <Text style={s.note}>Some values are missing</Text>}
                <Text style={s.note}>
                  {display(m.items.reduce((sum, food) => sum + food.amount, 0))}{" "}
                  g, {price(m.purchase)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
