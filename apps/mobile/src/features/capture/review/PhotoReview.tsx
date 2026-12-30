import { useState, type ReactNode } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { amount, display, scale, type Food, type Values } from "@diary/core";
import { shortName } from "../../catalogue/model";
import { color, styles as s } from "../../../ui/controls";

type Row = { id: number; food: Food; uncertain?: boolean };

function extraNutrients(n?: Values) {
  if (!n) return "No nutrient details available.";
  return (
    [
      n.sodium != null ? Math.round(n.sodium) + " mg sodium" : null,
      n.carbs != null ? display(n.carbs) + " g carbs" : null,
      n.fat != null ? display(n.fat) + " g fat" : null,
      n.fibre != null ? display(n.fibre) + " g fibre" : null,
      n.sugar != null ? display(n.sugar) + " g sugar" : null,
      n.saturatedFat != null
        ? display(n.saturatedFat) + " g saturated fat"
        : null,
    ]
      .filter(Boolean)
      .join(" · ") || "No other nutrients recorded."
  );
}

// Location data from older meals and the scan API is deliberately excluded.
// Show the edible portions in their original order, keyed by ingredient id.
export function PhotoReview({
  photo,
  rows,
  saved = false,
  children,
}: {
  photo: string;
  rows: Row[];
  saved?: boolean;
  children: ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [expanded, toggle] = useState(false);
  const [focus, inspect] = useState<number | null>(null);
  const stacked = width < 350 * fontScale;
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: expanded || stacked ? "column" : "row",
          alignItems: "center",
          gap: 16,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            expanded ? "Reduce meal photo" : "Enlarge meal photo"
          }
          accessibilityState={{ expanded }}
          onPress={() => toggle(!expanded)}
          style={{ width: expanded ? "100%" : 112, aspectRatio: 1 }}
        >
          <Image
            testID="plate-photo"
            accessibilityLabel={saved ? "Saved meal photo" : "Meal crop"}
            source={{ uri: "data:image/jpeg;base64," + photo }}
            resizeMode="contain"
            style={{ width: "100%", height: "100%", borderRadius: 16 }}
          />
        </Pressable>
        <View
          style={[
            { gap: 4 },
            expanded || stacked ? { width: "100%" } : { flex: 1 },
          ]}
        >
          {children}
        </View>
      </View>
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={[styles.heading, styles.name]}>Ingredients</Text>
          {!stacked && (
            <>
              <Text style={[styles.heading, styles.mass]}>Grams</Text>
              <Text style={[styles.heading, styles.energy]}>kcal</Text>
              <Text style={[styles.heading, styles.protein]}>Protein</Text>
            </>
          )}
        </View>
        {rows.map(({ food, id, uncertain }) => {
          const name = shortName(food);
          const valid =
            Number.isFinite(food.amount) &&
            food.amount > 0 &&
            (saved || food.amount <= 10000);
          const n =
            valid && Object.keys(food.values).length
              ? scale(food).scaled
              : undefined;
          const grams = valid
            ? food.amount < 0.1
              ? "<0.1"
              : display(food.amount)
            : "—";
          const kcal = amount("energy", n?.energy ?? null);
          const protein = display(n?.protein ?? null);
          const open = focus === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={"Inspect " + name}
              accessibilityState={{ expanded: open }}
              accessibilityHint={
                (uncertain ? "Check ingredient. " : "") +
                grams +
                " grams, " +
                kcal +
                " calories, " +
                protein +
                " grams protein. " +
                (open ? extraNutrients(n) : "Tap for details.")
              }
              onPress={() => inspect(open ? null : id)}
              style={({ pressed }) => [
                styles.row,
                (pressed || open) && styles.selected,
              ]}
            >
              <View
                style={stacked ? { gap: 5, paddingVertical: 10 } : styles.line}
              >
                <Text style={[styles.label, !stacked && styles.name]}>
                  {name}
                  {uncertain ? (
                    <Text style={{ color: color.red }}> · Check</Text>
                  ) : null}
                </Text>
                {stacked ? (
                  <View style={[s.row, { columnGap: 12 }]}>
                    <Text style={styles.value}>
                      {grams} g · {kcal} kcal
                    </Text>
                    <Text testID="plate-protein" style={styles.highlight}>
                      {protein} g protein
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text style={[styles.value, styles.mass]}>{grams}</Text>
                    <Text style={[styles.value, styles.energy]}>{kcal}</Text>
                    <Text
                      testID="plate-protein"
                      style={[styles.highlight, styles.protein]}
                    >
                      {protein}
                      {n?.protein != null ? " g" : ""}
                    </Text>
                  </>
                )}
              </View>
              {open && (
                <Text style={[s.note, { paddingBottom: 12 }]}>
                  {valid
                    ? extraNutrients(n)
                    : "Check the weight for this ingredient."}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  sheet: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
    backgroundColor: "#FFFDF6",
  },
  header: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    backgroundColor: "#F4E9D3",
    flexDirection: "row",
    alignItems: "center",
  },
  heading: {
    fontFamily: "Condensed",
    fontSize: 15,
    color: color.green,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  row: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.line,
    paddingHorizontal: 12,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 7,
  },
  name: { flex: 1, paddingRight: 4 },
  mass: { width: "16%", textAlign: "right" },
  energy: { width: "19%", textAlign: "right" },
  protein: { width: "23%", textAlign: "right" },
  label: { fontWeight: "600", fontSize: 15, color: color.ink },
  value: { fontVariant: ["tabular-nums"], fontSize: 14, color: color.ink },
  highlight: {
    fontVariant: ["tabular-nums"],
    fontSize: 15,
    fontWeight: "700",
    color: color.green,
  },
  selected: { backgroundColor: "#F7EFDA" },
});
