import { Pressable, Text, View } from "react-native";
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
import { SplitBar } from "../../ui/Macros";
import { MealPhoto } from "../../ui/MealPhoto";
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
export function RecentMeals({
  meals,
  reuse,
}: {
  meals: Meal[];
  reuse: (meal: Meal) => void;
}) {
  const today = localDay(new Date());
  return (
    <View>
      <Text style={[s.heading, { marginBottom: 6 }]}>Eaten recently</Text>
      {meals.map((m) => {
        const title = readable(m.caption || "") || mealTitle(m.items);
        const n = totals(m.items);
        const summary = listed(
          n.energy.value !== null && amount("energy", n.energy.value) + " kcal",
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
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              paddingVertical: 14,
              borderTopWidth: 1,
              borderColor: color.line,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <MealPhoto photo={m.photo} size={68} placeholder />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[s.number, { fontSize: 16 }]} numberOfLines={2}>
                {title}
              </Text>
              <Text style={s.note} numberOfLines={3}>
                {listed(
                  dayName(m.day, today),
                  m.stall,
                  mealSource(m),
                  display(m.items.reduce((sum, food) => sum + food.amount, 0)) +
                    " g",
                  price(m.purchase),
                )}
              </Text>
              {!m.photo && !!m.caption && m.items.length > 1 && (
                <Text style={s.note} numberOfLines={1}>
                  {m.items.map(shortName).join(", ")}
                </Text>
              )}
              {!!summary && <Text style={s.label}>{summary}</Text>}
              {partial && <Text style={s.note}>Some values are missing</Text>}
              <View style={{ marginTop: 5 }}>
                <SplitBar values={n} height={6} />
              </View>
            </View>
            <View
              style={{
                minHeight: 48,
                minWidth: 60,
                paddingHorizontal: 14,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: color.soft,
              }}
            >
              <Text
                style={{
                  fontFamily: font.bold,
                  fontSize: 15,
                  color: color.green,
                }}
              >
                Log
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
