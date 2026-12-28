import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { scale, display, totals, type Food } from "@diary/core";
import { shortName } from "../catalogue/model";
import { styles as s, color } from "../../ui/controls";
import { plateLayout, type Point } from "./plateLayout";
export type { Point } from "./plateLayout";

const ice = "#9FF3EC",
  navy = "#102532";
type Row = { food: Food; point: Point; uncertain?: boolean };
export function PhotoReview({ photo, rows }: { photo: string; rows: Row[] }) {
  const { width, fontScale } = useWindowDimensions();
  const [side, measure] = useState(Math.max(1, width - 48));
  const [focus, select] = useState<number | null>(null);
  const index = focus ?? 0;
  const columns = Math.max(1, Math.min(3, Math.floor(side / (98 * fontScale))));
  const rails = plateLayout(
    rows.map((r) => r.point),
    index,
    columns,
  );
  const items = rows.map(({ food, uncertain }) => ({
    name: shortName(food),
    amount: food.amount,
    uncertain,
    snapshot: Object.keys(food.values).length ? scale(food) : undefined,
  }));
  const sum = totals(items.flatMap((i) => (i.snapshot ? [i.snapshot] : [])));
  const grams = Math.round(items.reduce((n, i) => n + i.amount, 0));
  const current = items[index]!;
  const values = current.snapshot?.scaled;
  const partial =
    sum.energy.known !== items.length || sum.protein.known !== items.length;
  const paged = rows.length > 2 * columns;
  function rail(entries: (typeof rails)[number]) {
    if (!entries.length) return null;
    return (
      <View style={{ flexDirection: "row", paddingVertical: 5 }}>
        {entries.map(({ index: i }) => {
          const item = items[i]!,
            active = i === focus;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={"Inspect " + item.name}
              accessibilityHint="Tap again to show all markers"
              accessibilityState={{ selected: active }}
              onPress={() => select(active ? null : i)}
              style={{ flex: 1, paddingHorizontal: 3 }}
            >
              <View style={[styles.card, active && styles.active]}>
                <Text
                  numberOfLines={1}
                  style={[styles.name, active && { color: color.orange }]}
                >
                  {item.name}
                  {item.uncertain ? "?" : ""}
                </Text>
                <Text style={styles.mass}>{display(item.amount)} g</Text>
                <Text style={styles.line}>
                  {display(item.snapshot?.scaled.energy ?? null)} kcal
                </Text>
                <Text style={styles.line}>
                  {display(item.snapshot?.scaled.protein ?? null)} g protein
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View
      style={styles.frame}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) measure(w);
      }}
    >
      <View style={styles.header}>
        <Text style={[s.kicker, { color: ice, fontSize: 14 }]}>
          {partial ? "Partial estimate" : "Plate estimate"} · {rows.length}{" "}
          {rows.length === 1 ? "item" : "items"}
        </Text>
        <Text style={styles.summary}>
          {grams} g · {display(sum.energy.value)} kcal ·{" "}
          {display(sum.protein.value)} g protein
        </Text>
      </View>
      {rail(rails[0])}
      <View style={{ aspectRatio: 1 }}>
        <Image
          accessibilityLabel="Meal crop"
          source={{ uri: "data:image/jpeg;base64," + photo }}
          style={StyleSheet.absoluteFill}
        />
        {rails.map((entries, edge) =>
          entries.map(({ point, index: i }, j) => {
            if (!point || (focus !== null && focus !== i)) return null;
            const x = (side * point.x) / 100,
              y = (side * point.y) / 100;
            const line = {
              x1: ((j + 0.5) * side) / entries.length,
              y1: edge ? side : 0,
              x2: x,
              y2: y,
            };
            const tint = focus === i ? color.orange : ice;
            return (
              <View
                key={i}
                accessible
                accessibilityLabel={"Approximate position of " + items[i]!.name}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              >
                <Svg width="100%" height="100%">
                  <Line
                    {...line}
                    stroke={navy}
                    strokeOpacity={0.6}
                    strokeWidth={4}
                  />
                  <Line {...line} stroke={tint} strokeWidth={1.8} />
                  <Circle
                    cx={x}
                    cy={y}
                    r={13}
                    fill={navy}
                    fillOpacity={0.52}
                    stroke={tint}
                    strokeWidth={1.6}
                  />
                  <Circle
                    cx={x}
                    cy={y}
                    r={8}
                    fill="none"
                    stroke={tint}
                    strokeOpacity={0.72}
                  />
                  <Circle cx={x} cy={y} r={3.5} fill="white" />
                </Svg>
              </View>
            );
          }),
        )}
      </View>
      {rail(rails[1])}
      <View style={styles.footer}>
        {focus === null ? (
          <Text style={[styles.line, { flex: 1 }]}>
            {paged
              ? "Tap a food or cycle through all items"
              : "Tap a food for details"}
          </Text>
        ) : (
          <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
            <Text style={styles.summary}>
              {index + 1}/{rows.length} · {current.name}
              {current.uncertain ? "?" : ""} · {current.amount} g
            </Text>
            <Text style={styles.line}>
              {display(values?.energy ?? null)} kcal ·{" "}
              {display(values?.protein ?? null)} g protein
              {values?.sodium != null
                ? " · " + Math.round(values.sodium) + " mg sodium"
                : ""}
            </Text>
          </View>
        )}
        {rows.length > 1 && (
          <Pressable
            accessibilityLabel="Next ingredient"
            accessibilityRole="button"
            style={styles.next}
            onPress={() => select((index + 1) % rows.length)}
          >
            <Text style={[s.label, { color: navy }]}>Next ›</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  frame: { backgroundColor: navy, borderRadius: 18, overflow: "hidden" },
  header: { paddingHorizontal: 13, paddingTop: 12, paddingBottom: 4, gap: 3 },
  summary: { fontSize: 15, fontWeight: "700", color: color.paper },
  card: {
    flex: 1,
    backgroundColor: "#1B3646",
    borderWidth: 1,
    borderColor: "#568789",
    borderRadius: 9,
    borderTopRightRadius: 2,
    borderBottomLeftRadius: 2,
    padding: 6,
  },
  active: { borderColor: color.orange, backgroundColor: "#224975" },
  name: {
    fontFamily: "Condensed",
    textTransform: "uppercase",
    color: ice,
    fontSize: 14,
  },
  mass: {
    fontWeight: "800",
    color: color.paper,
    fontSize: 16,
    marginVertical: 2,
  },
  line: { fontSize: 12, color: "#E0EDEF" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingBottom: 8,
    paddingTop: 3,
    minHeight: 56,
  },
  next: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: ice,
  },
});
