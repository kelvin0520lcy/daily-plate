import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Line } from "react-native-svg";
import { display, scale, type Food } from "@diary/core";
import { shortName } from "../catalogue/model";
import { color, styles as s } from "../../ui/controls";
import {
  plateLayout,
  visiblePoints,
  type Point,
  type Position,
} from "./plateLayout";
export type { Point } from "./plateLayout";
type Row = { id: number; food: Food; point: Point; uncertain?: boolean };

export type Corrections = Record<number, Position | null>;
export function PhotoReview({
  photo,
  rows,
  custom = {},
  correct,
  saved = false,
}: {
  photo: string;
  rows: Row[];
  custom?: Corrections;
  correct?: (values: Corrections) => void;
  saved?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [side, measure] = useState(width - 48);
  const [focus, select] = useState<number | null>(null);
  const [placing, move] = useState(false);

  // Keep local marker edits while a weight field is temporarily empty.
  if (!rows.length) return null;
  const index = rows.findIndex((r) => r.id === focus);
  const current = rows[index];
  const points = visiblePoints(rows).map((p, i) => {
    const id = rows[i]!.id;
    return Object.hasOwn(custom, id) ? custom[id] : p;
  });
  const { w, h, labels, height } = plateLayout(points, side, fontScale);
  const visible = placing && current ? [] : labels;
  const located = visible.filter((l) => points[l.index]);
  const names = rows.map((r) => shortName(r.food));
  const values = rows.map(({ food }) =>
    Object.keys(food.values).length ? scale(food).scaled : undefined,
  );
  const nutrients = values[index];
  const choose = (i: number) => {
    move(false);
    select(rows[i]!.id === focus ? null : rows[i]!.id);
  };
  const action = (label: string, press: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.link}
      onPress={press}
    >
      <Text style={[s.label, { color: color.green }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View>
      <View
        testID="plate-photo"
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          if (width > 0) measure(width);
        }}
        style={{ height, borderRadius: 16, overflow: "hidden" }}
      >
        <Image
          accessibilityLabel={saved ? "Saved meal photo" : "Meal crop"}
          source={{ uri: "data:image/jpeg;base64," + photo }}
          resizeMode="contain"
          style={{ width: "100%", height: side, borderRadius: 16 }}
        />
        <Svg
          style={StyleSheet.absoluteFill}
          width="100%"
          height="100%"
          pointerEvents="none"
        >
          {located.map(({ x, y, ax, ay, index: i }) => (
            <Line
              key={i}
              x1={ax}
              y1={ay}
              x2={x}
              y2={y}
              stroke="rgba(10,22,28,.45)"
              strokeWidth={3.5}
            />
          ))}
          {located.map(({ x, y, ax, ay, index: i }) => (
            <Line
              key={i}
              x1={ax}
              y1={ay}
              x2={x}
              y2={y}
              stroke="white"
              strokeWidth={1.5}
            />
          ))}
        </Svg>
        {visible.map(({ x, y, index: i, left, top }) => {
          const p = points[i];
          return (
            <View
              style={StyleSheet.absoluteFill}
              key={rows[i]!.id}
              pointerEvents="box-none"
            >
              {p && (
                <View
                  accessible
                  pointerEvents="none"
                  accessibilityLabel={
                    (custom[rows[i]!.id] ? "Your" : "Approximate") +
                    " position of " +
                    names[i]
                  }
                  accessibilityValue={{
                    text: Math.round(p.x) + "%, " + Math.round(p.y) + "%",
                  }}
                  style={[styles.ring, { left: x - 8, top: y - 8 }]}
                >
                  <View style={styles.dot} />
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Inspect " + names[i]}
                accessibilityState={{ selected: i === index }}
                accessibilityHint={
                  (p ? "Approximate location. " : "No location. ") +
                  display(rows[i]!.food.amount) +
                  " grams, " +
                  display(values[i]?.energy ?? null) +
                  " calories, " +
                  display(values[i]?.protein ?? null) +
                  " grams protein"
                }
                onPress={() => choose(i)}
                style={[
                  styles.tag,
                  { left, top, width: w, height: h },
                  index === i && styles.active,
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.4}
                  style={styles.title}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.76}
                >
                  {names[i]!.replace(
                    /^mixed meat and seafood pieces$/i,
                    "Meat & seafood",
                  )}
                  {rows[i]!.uncertain ? "?" : ""}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.4}
                  style={styles.unit}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {display(rows[i]!.food.amount)} g ·{" "}
                  {display(values[i]?.energy ?? null)} kcal
                </Text>
                <Text
                  testID="plate-protein"
                  maxFontSizeMultiplier={1.4}
                  style={styles.protein}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {display(values[i]?.protein ?? null)} g protein
                </Text>
              </Pressable>
            </View>
          );
        })}
        {placing && current && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Place " + names[index]}
            style={{ position: "absolute", width: "100%", height: side }}
            onPress={({ nativeEvent: { locationX, locationY } }) => {
              if (!(
                locationX >= 0 &&
                locationY >= 0 &&
                locationX <= side &&
                locationY <= side
              ))
                return;
              correct?.({
                ...custom,
                [current.id]: {
                  x: (locationX * 100) / side,
                  y: (locationY * 100) / side,
                },
              });
              move(false);
            }}
          />
        )}
      </View>
      {current ? (
        <View style={{ paddingTop: 8, gap: 2 }}>
          <Text style={s.number} accessibilityLiveRegion="polite">
            {names[index]}
            {current.uncertain ? "?" : ""} · {current.food.amount} g
          </Text>
          {placing ? (
            <Text style={s.text}>Tap the food on the photo.</Text>
          ) : (
            <Text style={s.text}>
              {display(nutrients?.energy ?? null)} kcal ·{" "}
              {display(nutrients?.protein ?? null)} g protein
              {nutrients?.sodium != null
                ? " · " + Math.round(nutrients.sodium) + " mg sodium"
                : ""}
            </Text>
          )}
          <View style={styles.row}>
            {placing ? (
              action("Cancel move", () => move(false))
            ) : (
              <>
                {action("Done", () => select(null))}
                {correct &&
                  action(points[index] ? "Move marker" : "Place marker", () =>
                    move(true),
                  )}
                {correct &&
                  points[index] &&
                  action("Hide marker", () =>
                    correct?.({ ...custom, [current.id]: null }),
                  )}
              </>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  active: { borderColor: color.orange, borderWidth: 2 },
  protein: {
    fontVariant: ["tabular-nums"],
    color: "#B8F7E9",
    fontSize: 12,
    fontWeight: "700",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 12,
  },
  link: { minHeight: 48, justifyContent: "center", paddingHorizontal: 3 },
  tag: {
    position: "absolute",
    backgroundColor: "rgba(14,27,32,0.61)",
    borderRadius: 12,
    paddingHorizontal: 6,
    justifyContent: "center",
    borderColor: "rgba(255,255,255,0.46)",
    borderWidth: 1,
  },
  title: {
    fontSize: 14,
    fontFamily: "Condensed",
    textTransform: "uppercase",
    color: "white",
  },
  unit: { fontVariant: ["tabular-nums"], fontSize: 12, color: "white" },
  ring: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "white",
    backgroundColor: "rgba(15,27,37,0.54)",
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { backgroundColor: "white", width: 6, height: 6, borderRadius: 3 },
});
