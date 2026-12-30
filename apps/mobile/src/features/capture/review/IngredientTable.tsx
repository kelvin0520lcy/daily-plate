import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  amount,
  display,
  listed,
  scale,
  type Food,
  type Values,
} from "@diary/core";
import { shortName } from "../../catalogue/model";
import type { Point } from "./markers";
import { color, styles as s } from "../../../ui/controls";

export type Row = {
  id: number;
  food: Food;
  uncertain?: boolean;
  point?: Point | null;
};

function extraNutrients(n?: Values) {
  if (!n) return "No nutrient details available.";
  return (
    listed(
      n.sodium != null ? Math.round(n.sodium) + " mg sodium" : null,
      n.carbs != null ? display(n.carbs) + " g carbs" : null,
      n.fat != null ? display(n.fat) + " g fat" : null,
      n.fibre != null ? display(n.fibre) + " g fibre" : null,
      n.sugar != null ? display(n.sugar) + " g sugar" : null,
      n.saturatedFat != null
        ? display(n.saturatedFat) + " g saturated fat"
        : null,
    ) || "No other nutrients recorded."
  );
}

/** Edible portions in their original order, keyed by ingredient id. */
export function IngredientTable({
  rows,
  focus,
  inspect,
  editor,
  saved = false,
}: {
  rows: Row[];
  focus: number | null;
  inspect: (id: number | null) => void;
  /** Shown inside the open row, to correct that food. */
  editor?: (id: number) => ReactNode;
  saved?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  // Numbers match the dots on the photo.
  const numbered = rows.some((row) => row.point);
  const stacked = width < 350 * fontScale;
  return (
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
      {rows.map(({ food, id, uncertain }, index) => {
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
          <View key={id} style={[styles.row, open && styles.selected]}>
            <Pressable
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
              style={({ pressed }) => pressed && { opacity: 0.6 }}
            >
              <View
                style={stacked ? { gap: 5, paddingVertical: 10 } : styles.line}
              >
                <View style={[{ gap: 4 }, !stacked && styles.name]}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {numbered && <Text style={styles.number}>{index + 1}</Text>}
                    <Text style={[styles.label, { flexShrink: 1 }]}>
                      {name}
                    </Text>
                  </View>
                  {uncertain && <Text style={styles.check}>Please check</Text>}
                </View>
                {stacked ? (
                  <View style={[s.row, { columnGap: 12 }]}>
                    <Text style={styles.value}>
                      {grams} g, {kcal} kcal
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
            {open && editor?.(id)}
          </View>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  sheet: {
    borderRadius: 20,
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
  number: {
    minWidth: 14,
    fontFamily: "Condensed",
    fontSize: 17,
    color: color.green,
  },
  value: { fontVariant: ["tabular-nums"], fontSize: 14, color: color.ink },
  highlight: {
    fontVariant: ["tabular-nums"],
    fontSize: 15,
    fontWeight: "700",
    color: color.green,
  },
  check: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 13,
    fontWeight: "600",
    color: color.red,
    backgroundColor: "#FBE3DA",
  },
  selected: { backgroundColor: "#F7EFDA" },
});
