import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  type GestureResponderEvent,
  Image,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { display } from "@diary/core";
import { shortName } from "../../catalogue/model";
import { color, styles as s } from "../../../ui/controls";
import { usePageTask } from "../../../ui/PageTask";
import { brand, font } from "../../../ui/theme";
import type { Row } from "./IngredientTable";
import { arrange, besideDot, type Box, type Tag } from "./labels";
import { locate, nearest, place, spread, type Point } from "./markers";

const dot = 26;
const target = 48;
const glass = 124;
const zoom = 2.4;

/** Where the button for the names may lie. The top right has other buttons. */
type Corner = { right: boolean; top: boolean };
const corners: [Corner, ...Corner[]] = [
  { right: false, top: false },
  { right: true, top: false },
  { right: false, top: true },
];

/** An enlarged round view of the spot under the finger, kept clear of it. */
function Magnifier({
  photo,
  at,
  side,
}: {
  photo: string;
  at: Point;
  side: number;
}) {
  const above = at.y > glass + 44;
  const left = above
    ? Math.min(side - glass - 6, Math.max(6, at.x - glass / 2))
    : at.x > side / 2
      ? Math.max(6, at.x - glass - 50)
      : Math.min(side - glass - 6, at.x + 50);
  const top = above ? at.y - glass - 40 : 6;
  return (
    <View
      testID="magnifier"
      pointerEvents="none"
      style={{
        position: "absolute",
        left,
        top,
        width: glass,
        height: glass,
        borderRadius: glass / 2,
        borderWidth: 4,
        borderColor: brand.white,
        backgroundColor: brand.ink,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 5,
        elevation: 6,
      }}
    >
      <Image
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={{
          position: "absolute",
          width: side * zoom,
          height: side * zoom,
          left: glass / 2 - 4 - at.x * zoom,
          top: glass / 2 - 4 - at.y * zoom,
        }}
      />
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          borderWidth: 3,
          borderColor: brand.yolk,
        }}
      />
    </View>
  );
}

const weighed = ({ food, uncertain }: Row) =>
  food.amount > 0
    ? display(food.amount) + " g" + (uncertain ? ", a guess" : "")
    : "Check it";

/** The name and weight of a food, on a slip of paper beside its dot. */
function Slip({
  tag,
  active,
  doubtful,
  size,
}: {
  tag: Tag;
  active: boolean;
  doubtful?: boolean;
  size: number;
}) {
  const beside = tag.side === "over" ? 0 : dot + besideDot;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        left: tag.box.x + (tag.side === "right" ? beside : 0),
        top: tag.box.y,
        width: tag.box.w - beside,
        height: tag.box.h,
        borderRadius: 4,
        paddingHorizontal: 7,
        justifyContent: "center",
        backgroundColor: active
          ? brand.yolk
          : doubtful
            ? "#FFEFA8"
            : brand.white,
        boxShadow: "0 3px 8px rgba(0,0,0,0.3)",
        zIndex: active ? 2 : 1,
      }}
    >
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          color: brand.ink,
          fontFamily: tag.detail ? font.text : font.semi,
          fontSize: size,
          lineHeight: size * 1.3,
        }}
      >
        {tag.text}
      </Text>
      {!!tag.detail && (
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            color: brand.ink,
            fontFamily: font.bold,
            fontSize: size * 1.16,
            lineHeight: size * 1.45,
          }}
        >
          {tag.detail}
        </Text>
      )}
    </View>
  );
}

/**
 * The whole square photo with a number and a short name on each located food.
 * The numbers match the strip and the table. A selected dot can be dragged.
 */
export function MarkedPhoto({
  photo,
  description,
  rows,
  focus,
  inspect,
  move,
  moving,
  endMove,
  children,
  bare = false,
}: {
  photo: string;
  description: string;
  rows: Row[];
  focus: number | null;
  inspect: (id: number | null) => void;
  move?: (id: number, point: Point | null) => void;
  /** Every touch places the selected dot, until Done. Cancel puts it back. */
  moving?: { from: Point | null };
  endMove?: () => void;
  /** Buttons in the top right corner. */
  children?: ReactNode;
  /** Fills the width of the screen, without rounded corners. */
  bare?: boolean;
}) {
  const { height, fontScale } = useWindowDimensions();
  const [side, setSide] = useState(0);
  const [drag, setDrag] = useState<Point>();
  const [names, showNames] = useState(true);
  const start = useRef({ x: 0, y: 0, dot: { x: 0, y: 0 }, moved: false });
  const size = 13 * Math.min(1.25, Math.max(1, fontScale));
  const marked = useMemo(
    () =>
      rows.flatMap((row, i) =>
        row.point ? [{ row, number: i + 1, point: row.point }] : [],
      ),
    [rows],
  );
  const selected = marked.findIndex(({ row }) => row.id === focus);
  const { dots, tags, corner } = useMemo(() => {
    if (!side) return { dots: [], tags: [], corner: corners[0] };
    const dots = spread(
      marked.map(({ point }) => place(point, side, dot / 2)),
      dot,
      side,
      dot / 2,
    );
    // The button for the names goes where it covers no dot.
    const box = (c: Corner): Box => ({
      x: c.right ? side - 134 : 0,
      y: c.top ? 0 : side - 54,
      w: 134,
      h: 54,
    });
    const clear = (c: Corner) =>
      dots.every(
        (d) =>
          d.x < box(c).x - dot / 2 ||
          d.x > box(c).x + box(c).w + dot / 2 ||
          d.y < box(c).y - dot / 2 ||
          d.y > box(c).y + box(c).h + dot / 2,
      );
    const corner = corners.find(clear) ?? corners[0];
    const blocked: Box[] = [
      ...(children ? [{ x: side - 172, y: 0, w: 172, h: 64 }] : []),
      box(corner),
    ];
    return {
      dots,
      corner,
      tags: arrange(
        dots,
        marked.map(({ row }) => shortName(row.food)),
        {
          side,
          dot,
          size,
          first: selected,
          blocked,
          details: marked.map(({ row }) => weighed(row)),
        },
      ),
    };
  }, [children, marked, selected, side, size]);
  const at = drag ?? dots[selected];
  const lifted = !!moving && selected >= 0;
  function putBack() {
    if (lifted) move?.(marked[selected]!.row.id, moving.from);
    endMove?.();
  }
  // A photo taller than the screen must still scroll to reach Done.
  usePageTask(lifted, side < height - 160, putBack);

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
  /** Drags one dot, from its own spot or from wherever the photo is touched. */
  const pull = (id: number, centre: Point | undefined, index: number) => ({
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: ({ nativeEvent }: GestureResponderEvent) => {
      const from = centre ?? {
        x: nativeEvent.locationX,
        y: nativeEvent.locationY,
      };
      start.current = {
        x: nativeEvent.pageX,
        y: nativeEvent.pageY,
        dot: from,
        moved: !centre,
      };
      if (!centre) setDrag(place(locate(from, side), side, dot / 2));
      // Only this answer keeps the page from scrolling on Android.
      return true;
    },
    onResponderMove: (event: GestureResponderEvent) => {
      const { dx, dy, to } = dragged(event);
      if (!start.current.moved && Math.hypot(dx, dy) < 6) return;
      start.current.moved = true;
      setDrag(place(locate(to, side), side, dot / 2));
    },
    onResponderRelease: (event: GestureResponderEvent) => {
      setDrag(undefined);
      if (start.current.moved) move?.(id, locate(dragged(event).to, side));
      else press(index, event);
    },
    onResponderTerminate: () => setDrag(undefined),
  });
  const rounding = bare ? 0 : 4;
  const tight = side < 340 * fontScale;
  const link = (title: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ minHeight: 48, justifyContent: "center" }}
    >
      <Text
        maxFontSizeMultiplier={1.15}
        style={[s.label, { color: color.green }]}
      >
        {title}
      </Text>
    </Pressable>
  );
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
          style={{ width: "100%", height: "100%", borderRadius: rounding }}
        />
      </Pressable>
      {bare && (
        // Continues the photo behind the rounded corners of the panel below.
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            height: 28,
            overflow: "hidden",
          }}
        >
          <Image
            source={{ uri: "data:image/jpeg;base64," + photo }}
            style={{
              width: "100%",
              aspectRatio: 1,
              transform: [{ scaleY: -1 }],
            }}
          />
        </View>
      )}
      {dots.map((centre, i) => {
        const { row, number } = marked[i]!;
        const active = i === selected;
        if ((!names || lifted) && !active) return null;
        const position = active && at ? at : centre;
        const tag = active && (drag || !names) ? undefined : tags[i];
        const common = {
          accessibilityRole: "button" as const,
          accessibilityLabel: number + ", " + shortName(row.food),
          accessibilityState: { selected: active },
          accessibilityValue: { text: weighed(row) },
          style: {
            position: "absolute" as const,
            left: position.x - target / 2,
            top: position.y - target / 2,
            width: target,
            height: target,
            justifyContent: "center" as const,
            zIndex: active ? 2 : 1,
          },
        };
        const face = (
          <View
            pointerEvents="none"
            // Android can lose the rounding when only the colour changes.
            key={active ? "on" : "off"}
            style={{
              alignSelf: "center",
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              borderWidth: 2,
              borderColor: brand.white,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? brand.green : brand.yolk,
            }}
          >
            <Text
              allowFontScaling={false}
              style={{
                fontFamily: font.bold,
                fontSize: 13,
                color: active ? brand.white : brand.ink,
              }}
            >
              {number}
            </Text>
          </View>
        );
        const name = tag && names && (
          <Slip
            key={"name" + row.id}
            tag={tag}
            active={active}
            doubtful={row.uncertain}
            size={size}
          />
        );
        return [
          name,
          !active || !move ? (
            <Pressable
              key={row.id}
              {...common}
              onPress={(event) => press(i, event)}
            >
              {face}
            </Pressable>
          ) : (
            // Only the selected dot takes the drag, so the page still scrolls.
            <View
              key={row.id}
              {...common}
              accessible
              accessibilityActions={[{ name: "activate" }]}
              onAccessibilityAction={() => inspect(null)}
              {...pull(row.id, centre, i)}
            >
              {face}
            </View>
          ),
        ];
      })}
      {marked.length > 0 && !drag && !lifted && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: names }}
          onPress={() => showNames(!names)}
          style={{
            position: "absolute",
            ...(corner.right ? { right: 8 } : { left: 8 }),
            ...(corner.top ? { top: 4 } : { bottom: 4 }),
            minHeight: 48,
            justifyContent: "center",
            zIndex: 3,
          }}
        >
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
              backgroundColor: "rgba(255,255,255,0.92)",
            }}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              style={{ fontFamily: font.semi, fontSize: 13, color: brand.ink }}
            >
              {names ? "Hide names" : "Show names"}
            </Text>
          </View>
        </Pressable>
      )}
      {!lifted && !drag && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: 10,
            right: 12,
            flexDirection: "row",
            gap: 8,
            zIndex: 3,
          }}
        >
          {children}
        </View>
      )}
      {lifted && (
        <>
          <View
            testID="move-area"
            accessible={false}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              zIndex: 4,
            }}
            {...pull(marked[selected]!.row.id, undefined, selected)}
          />
          {!drag && tight && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 12,
                top: 12,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: color.float,
                zIndex: 6,
              }}
            >
              <Text maxFontSizeMultiplier={1.3} style={s.label}>
                Drag to the food
              </Text>
            </View>
          )}
          {!drag && (
            <View
              style={{
                position: "absolute",
                left: 12,
                right: 12,
                bottom: 10,
                paddingHorizontal: 18,
                paddingVertical: 2,
                borderRadius: 26,
                backgroundColor: color.float,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                columnGap: 14,
                zIndex: 6,
              }}
            >
              {!tight && <Text style={s.label}>Drag to the food</Text>}
              {link("Hide dot", () => {
                move?.(marked[selected]!.row.id, null);
                endMove?.();
              })}
              {link("Cancel", putBack)}
              {link("Done", () => endMove?.())}
            </View>
          )}
        </>
      )}
      {drag && <Magnifier photo={photo} at={drag} side={side} />}
    </View>
  );
}
