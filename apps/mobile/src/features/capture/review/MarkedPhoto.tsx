import { useRef, useState } from "react";
import {
  Image,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import { amount, display, scale } from "@diary/core";
import { shortName } from "../../catalogue/model";
import { color, styles as s } from "../../../ui/controls";
import type { Row } from "./IngredientTable";
import { locate, nearest, place, spread, type Point } from "./markers";

const dot = 28;
const target = 48;
const label = 176;

function Callout({ row, at, side }: { row: Row; at: Point; side: number }) {
  const { food } = row;
  const energy =
    food.amount > 0 && Object.keys(food.values).length
      ? scale(food).scaled.energy
      : undefined;
  const below = at.y < side * 0.3;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: label,
        left: Math.min(side - label - 8, Math.max(8, at.x - label / 2)),
        ...(below
          ? { top: at.y + dot / 2 + 6 }
          : { bottom: side - at.y + dot / 2 + 6 }),
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 14,
        backgroundColor: color.ink,
        alignItems: "center",
      }}
    >
      <Text
        numberOfLines={2}
        style={[s.label, { color: color.paper, textAlign: "center" }]}
      >
        {shortName(food)}
      </Text>
      <Text style={[s.note, { color: "#E9E3D2" }]}>
        {food.amount > 0 ? display(food.amount) + " g" : "Check the weight"}
        {energy !== undefined && ", " + amount("energy", energy) + " kcal"}
      </Text>
    </View>
  );
}

/**
 * The whole square photo with a numbered dot on each located ingredient. The
 * numbers match the ingredient table. A selected dot can be dragged.
 */
export function MarkedPhoto({
  photo,
  description,
  rows,
  focus,
  inspect,
  move,
}: {
  photo: string;
  description: string;
  rows: Row[];
  focus: number | null;
  inspect: (id: number | null) => void;
  move?: (id: number, point: Point) => void;
}) {
  const [side, setSide] = useState(0);
  const [drag, setDrag] = useState<Point>();
  const start = useRef({ x: 0, y: 0, dot: { x: 0, y: 0 }, moved: false });
  const marked = rows.flatMap((row, i) =>
    row.point ? [{ row, number: i + 1, point: row.point }] : [],
  );
  const dots = side
    ? spread(
        marked.map(({ point }) => place(point, side, dot / 2)),
        dot,
        side,
        dot / 2,
      )
    : [];
  const selected = marked.findIndex(({ row }) => row.id === focus);
  const at = drag ?? dots[selected];

  // Tap areas of close dots overlap, so the closest number wins.
  function press(index: number, { nativeEvent }: GestureResponderEvent) {
    const centre = dots[index]!;
    const { locationX = target / 2, locationY = target / 2 } =
      nativeEvent ?? {};
    const hit = nearest(dots, {
      x: centre.x + locationX - target / 2,
      y: centre.y + locationY - target / 2,
    });
    inspect(hit === selected ? null : marked[hit]!.row.id);
  }
  function dragged({ nativeEvent }: GestureResponderEvent) {
    const { x, y, dot: from } = start.current;
    return {
      dx: nativeEvent.pageX - x,
      dy: nativeEvent.pageY - y,
      to: {
        x: from.x + nativeEvent.pageX - x,
        y: from.y + nativeEvent.pageY - y,
      },
    };
  }
  return (
    <View
      testID="marked-photo"
      onLayout={({ nativeEvent }) => setSide(nativeEvent.layout.width)}
      style={{ width: "100%", aspectRatio: 1 }}
    >
      <Pressable
        accessible={false}
        onPress={() => inspect(null)}
        style={{ width: "100%", height: "100%" }}
      >
        <Image
          testID="plate-photo"
          accessibilityLabel={description}
          source={{ uri: "data:image/jpeg;base64," + photo }}
          resizeMode="contain"
          style={{ width: "100%", height: "100%", borderRadius: 24 }}
        />
      </Pressable>
      {dots.map((centre, i) => {
        const { row, number } = marked[i]!;
        const active = i === selected;
        const position = active && at ? at : centre;
        const common = {
          accessibilityRole: "button" as const,
          accessibilityLabel: number + ", " + shortName(row.food),
          accessibilityState: { selected: active },
          style: {
            position: "absolute" as const,
            left: position.x - target / 2,
            top: position.y - target / 2,
            width: target,
            height: target,
            alignItems: "center" as const,
            justifyContent: "center" as const,
            zIndex: active ? 1 : 0,
          },
        };
        const face = (
          <View
            pointerEvents="none"
            key={active ? "on" : "off"}
            style={{
              width: active ? dot + 6 : dot,
              height: active ? dot + 6 : dot,
              borderRadius: dot,
              borderWidth: 2,
              borderColor: "#FFFDF6",
              backgroundColor: active ? color.red : color.green,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              allowFontScaling={false}
              style={{
                color: color.paper,
                fontFamily: "Condensed",
                fontSize: 16,
              }}
            >
              {number}
            </Text>
          </View>
        );
        if (!active || !move)
          return (
            <Pressable
              key={row.id}
              {...common}
              onPress={(event) => press(i, event)}
            >
              {face}
            </Pressable>
          );
        // Only the selected dot takes the drag, so the page still scrolls.
        return (
          <View
            key={row.id}
            {...common}
            accessible
            accessibilityActions={[{ name: "activate" }]}
            onAccessibilityAction={() => inspect(null)}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={({ nativeEvent }) => {
              start.current = {
                x: nativeEvent.pageX,
                y: nativeEvent.pageY,
                dot: centre,
                moved: false,
              };
              // Only this answer keeps the page from scrolling on Android.
              return true;
            }}
            onResponderMove={(event) => {
              const { dx, dy, to } = dragged(event);
              if (!start.current.moved && Math.hypot(dx, dy) < 6) return;
              start.current.moved = true;
              setDrag(place(locate(to, side), side, dot / 2));
            }}
            onResponderRelease={(event) => {
              setDrag(undefined);
              if (start.current.moved)
                move(row.id, locate(dragged(event).to, side));
              else press(i, event);
            }}
            onResponderTerminate={() => setDrag(undefined)}
          >
            {face}
          </View>
        );
      })}
      {selected >= 0 && at && !drag && (
        <Callout row={marked[selected]!.row} at={at} side={side} />
      )}
    </View>
  );
}
