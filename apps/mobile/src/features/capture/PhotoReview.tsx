import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { scale, display, type Food } from "@diary/core";
import { shortName } from "../catalogue/model";
import { Action, styles as s, color } from "../../ui/controls";
export type Point = { x: number; y: number } | null | undefined;
// Both import and camera paths submit a square crop. Keep the card opposite the pin.
export function PhotoReview({
  photo,
  rows,
}: {
  photo: string;
  rows: { food: Food; point: Point; uncertain?: boolean }[];
}) {
  const [index, select] = useState(0);
  const i = Math.min(index, rows.length - 1);
  const { food, point, uncertain } = rows[i]!;
  const name = shortName(food);
  const values = Object.keys(food.values).length ? scale(food).scaled : {};
  return (
    <View
      style={{
        aspectRatio: 1,
        borderRadius: 18,
        overflow: "hidden",
        backgroundColor: color.ink,
      }}
    >
      <Image
        accessibilityLabel="Meal crop"
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={StyleSheet.absoluteFill}
      />
      {point && (
        <View
          accessible
          accessibilityLabel={"Approximate position of " + name}
          style={{
            position: "absolute",
            left: `${point.x}%`,
            top: `${point.y}%`,
            marginLeft: -10,
            marginTop: -10,
            width: 20,
            height: 20,
            borderRadius: 10,
            borderWidth: 4,
            borderColor: color.paper,
            backgroundColor: color.green,
          }}
        />
      )}
      <View
        style={{
          position: "absolute",
          left: 9,
          right: 9,
          ...(point && point.y > 50 ? { top: 9 } : { bottom: 9 }),
          backgroundColor: "rgba(18,42,34,0.94)",
          padding: 11,
          borderRadius: 13,
          gap: 4,
        }}
      >
        <Text
          style={[s.label, { color: color.paper }]}
          accessibilityLiveRegion="polite"
        >
          {i + 1}/{rows.length} · {name}
          {uncertain ? "?" : ""} · {food.amount} g
        </Text>
        <Text style={[s.text, { color: color.paper }]}>
          {display(values.energy ?? null)} kcal ·{" "}
          {display(values.protein ?? null)} g protein
          {values.sodium != null
            ? " · " + Math.round(values.sodium) + " mg sodium"
            : ""}
        </Text>
        {rows.length > 1 && (
          <Action
            title="Next ingredient"
            kind="light"
            onPress={() => select((i + 1) % rows.length)}
          />
        )}
      </View>
    </View>
  );
}
