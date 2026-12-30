import { Pressable, ScrollView, Text, View } from "react-native";
import { amount, dayName, display, localDay, price, totals } from "@diary/core";
import type { Meal } from "../diary/model";
import { mealTitle } from "../catalogue/model";
import { color, styles as s } from "../../ui/controls";
import { MealPhoto } from "../../ui/MealPhoto";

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
      <Text style={s.kicker}>Recent meals · tap to repeat</Text>
      <ScrollView
        horizontal
        contentContainerStyle={{ gap: 10 }}
        keyboardShouldPersistTaps="handled"
      >
        {meals.map((m) => {
          const title = m.caption || mealTitle(m.items);
          const n = totals(m.items);
          const summary = [
            n.energy.value !== null
              ? amount("energy", n.energy.value) + " kcal"
              : null,
            n.protein.value !== null
              ? display(n.protein.value) + " g protein"
              : null,
          ]
            .filter(Boolean)
            .join(" · ");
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
                dayName(m.day, today) +
                " · " +
                summary +
                (partial ? " · partial" : "") +
                ". Opens review before saving."
              }
              onPress={() => reuse(m)}
              style={({ pressed }) => [
                s.card,
                {
                  borderRadius: 16,
                  width: 232,
                  padding: 12,
                  gap: 7,
                  backgroundColor: pressed ? "#F4EAD4" : "#FFFDF6",
                },
              ]}
            >
              <View style={[s.row, { alignItems: "center" }]}>
                <MealPhoto photo={m.photo} size={54} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[s.label, { fontSize: 16 }]} numberOfLines={2}>
                    {title}
                  </Text>
                  <Text style={s.note} numberOfLines={1}>
                    {[m.stall, dayName(m.day, today)]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
              </View>
              <Text style={s.note}>
                {display(m.items.reduce((sum, food) => sum + food.amount, 0))} g
                · {price(m.purchase)}
              </Text>
              {!!summary && (
                <Text style={[s.label, { color: color.green }]}>
                  {summary}
                  {partial ? " · partial" : ""}
                </Text>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
