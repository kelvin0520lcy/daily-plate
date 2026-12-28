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
  placeLabels,
  visiblePoints,
  type Point,
  type Position,
} from "./plateLayout";
export type { Point } from "./plateLayout";
type Row = { id: number; food: Food; point: Point; uncertain?: boolean };

export function PhotoReview({ photo, rows }: { photo: string; rows: Row[] }) {
  const { width, fontScale } = useWindowDimensions();
  const [side, measure] = useState(width - 48);
  const [focus, select] = useState<number | null>(null);
  const [placing, move] = useState(false);
  const [custom, correct] = useState<Record<number, Position | null>>({});
  // Keep local marker edits while a weight field is temporarily empty.
  if (!rows.length) return null;
  const index = rows.findIndex((r) => r.id === focus);
  const current = rows[index];
  const points = visiblePoints(rows).map((p, i) => {
    const id = rows[i]!.id;
    return Object.hasOwn(custom, id) ? custom[id] : p;
  });
  const w = Math.min(side - 12, Math.round(112 * fontScale)),
    h = Math.max(48, Math.round(47 * fontScale));
  const labels =
    placing && current
      ? []
      : placeLabels(
          points.map((p, i) => (current && i !== index ? null : p)),
          side,
          w,
          h,
        );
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
        style={{ aspectRatio: 1, borderRadius: 16, overflow: "hidden" }}
      >
        <Image
          accessibilityLabel="Meal crop"
          source={{ uri: "data:image/jpeg;base64," + photo }}
          resizeMode="contain"
          style={StyleSheet.absoluteFill}
        />
        <Svg
          style={StyleSheet.absoluteFill}
          width="100%"
          height="100%"
          pointerEvents="none"
        >
          {labels.map(({ x, y, ax, ay, index: i }) => (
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
          {labels.map(({ x, y, ax, ay, index: i }) => (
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
        {labels.map(({ x, y, index: i, left, top }) => {
          const p = points[i]!;
          return (
            <View
              style={StyleSheet.absoluteFill}
              key={rows[i]!.id}
              pointerEvents="box-none"
            >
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Inspect " + names[i]}
                accessibilityState={{ selected: i === index }}
                onPress={() => choose(i)}
                style={[styles.tag, { left, top, width: w, height: h }]}
              >
                <Text
                  style={styles.title}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.76}
                >
                  {names[i]}
                </Text>
                <Text
                  style={styles.unit}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {display(rows[i]!.food.amount)} g ·{" "}
                  {display(values[i]?.energy ?? null)} kcal
                </Text>
              </Pressable>
            </View>
          );
        })}
        {placing && current && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Place " + names[index]}
            style={StyleSheet.absoluteFill}
            onPress={({ nativeEvent: { locationX, locationY } }) => {
              if (!(
                locationX >= 0 &&
                locationY >= 0 &&
                locationX <= side &&
                locationY <= side
              ))
                return;
              correct({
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
            {index + 1}/{rows.length} · {names[index]}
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
                {action(points[index] ? "Move marker" : "Place marker", () =>
                  move(true),
                )}
                {points[index] &&
                  action("Hide marker", () =>
                    correct({ ...custom, [current.id]: null }),
                  )}
                {rows.length > 1 &&
                  action("Next ingredient", () =>
                    choose((index + 1) % rows.length),
                  )}
              </>
            )}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.row}>
            {rows.map((row, i) =>
              labels.some((l) => l.index === i) ? null : (
                <Pressable
                  key={row.id}
                  accessibilityRole="button"
                  accessibilityLabel={"Inspect " + names[i]}
                  onPress={() => choose(i)}
                  style={styles.link}
                >
                  <Text style={[s.label, { color: color.green }]}>
                    {names[i]}
                    {row.uncertain ? "?" : ""}
                  </Text>
                </Pressable>
              ),
            )}
          </View>
          <View style={styles.row}>
            <Text style={[s.note, { flex: 1 }]}>
              Tap a food to check its portion or marker.
            </Text>
            {rows.length > 1 && action("Next ingredient", () => choose(1))}
          </View>
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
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
    paddingHorizontal: 8,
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
  unit: { fontSize: 12, color: "white" },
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
