import { useRef, useState } from "react";
import {
  Animated,
  type GestureResponderEvent,
  Pressable,
  Text,
  View,
} from "react-native";
import Svg, { Defs, Line, Path, Pattern, Rect } from "react-native-svg";
import type { MealKind } from "@diary/core";
import { color, styles as s } from "../../ui/controls";
import { brand, font } from "../../ui/theme";
import { useGlide } from "../../ui/useGlide";

export type Column = {
  day: string;
  name: string;
  /** Read aloud for this day. */
  label: string;
  value: number | null;
  /** Over the bar, such as "1,861" or "No log". */
  text: string;
  /** In a sentence, such as "At least 1,861 kcal". */
  bubble: string;
  partial: boolean;
  target: number;
  future: boolean;
  /** The day's meals, from breakfast at the bottom. */
  parts: { value: number; kind: MealKind }[];
};

const plot = 150;
const top = 42;
/** The height of a number over its bar, with large letters. */
const label = 21;

/** Marks a day whose foods don't all have a value. */
export function Stripes({ round = 7 }: { round?: number }) {
  return (
    <View
      style={{
        flex: 1,
        alignSelf: "stretch",
        borderRadius: round,
        overflow: "hidden",
      }}
    >
      <Svg width="100%" height="100%" accessible={false}>
        <Defs>
          <Pattern
            id="stripes"
            width={8}
            height={8}
            patternUnits="userSpaceOnUse"
          >
            <Rect width={8} height={8} fill={color.barSoft} opacity={0.6} />
            <Path
              d="M-2 2L2 -2M0 8L8 0M6 10L10 6"
              stroke={color.bar}
              strokeWidth={2.4}
            />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#stripes)" />
      </Svg>
    </View>
  );
}

function Bar({ column, tall }: { column: Column; tall: number }) {
  const height = useGlide(tall, 300);
  const sum = column.parts.reduce((n, part) => n + part.value, 0);
  if (column.value === null) return null;
  return (
    <Animated.View style={{ height, width: "72%", maxWidth: 48, minHeight: 4 }}>
      {column.partial ? (
        <Stripes round={2} />
      ) : (
        <View style={{ flex: 1, gap: 1.5 }}>
          {[...column.parts].reverse().map(({ value, kind }, i) =>
            value > 0 ? (
              <View
                key={i}
                style={{
                  flex: Math.max(0.02, value / sum),
                  borderRadius: 2,
                  backgroundColor: color.kinds[kind],
                }}
              />
            ) : null,
          )}
          {!sum && <View style={{ flex: 1, backgroundColor: color.track }} />}
        </View>
      )}
    </Animated.View>
  );
}

/** Seven days as bars. Tap a day, or slide sideways across the week. */
export function WeekChart({
  columns,
  chosen,
  choose,
  goal,
  word,
  floor,
}: {
  columns: Column[];
  chosen: number;
  choose: (index: number) => void;
  /** Written over the line, when the whole week shares one goal. */
  goal?: string;
  word: string;
  /** The least that a full height stands for. */
  floor: number;
}) {
  const [width, setWidth] = useState(0);
  const start = useRef({ x: 0, y: 0, left: 0 });
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const step = width / 7;
  const most = Math.max(
    floor,
    ...columns.map((c) => Math.max(c.value ?? 0, c.target * 1.12)),
  );
  const up = (value: number) => (value / most) * plot;
  /** Over the bar, or over the goal line if the number would sit on it. */
  const above = ({ value, target }: Column) => {
    const bar = up(value ?? 0) + 3;
    const line = up(target);
    return target > 0 && line > bar - 3 && line < bar + label ? line + 3 : bar;
  };
  const band = useGlide(chosen * step, 200);
  function slide({ nativeEvent }: GestureResponderEvent) {
    if (!step) return;
    const index = Math.floor((nativeEvent.pageX - start.current.left) / step);
    const next = Math.max(0, Math.min(6, index));
    if (next !== chosen && !columns[next]!.future) choose(next);
  }
  return (
    <View
      ref={box}
      testID="week-chart"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponderCapture={({ nativeEvent }) => {
        const { pageX, pageY } = nativeEvent;
        start.current = { ...start.current, x: pageX, y: pageY };
        return false;
      }}
      // Up and down still scrolls the page. Only a clear sideways move slides.
      onMoveShouldSetResponderCapture={({ nativeEvent }) => {
        const dx = Math.abs(nativeEvent.pageX - start.current.x);
        const dy = Math.abs(nativeEvent.pageY - start.current.y);
        return dx > 8 && dx > dy * 1.4;
      }}
      onResponderTerminationRequest={() => false}
      onResponderGrant={() => {
        box.current?.measure((_x, _y, _w, _h, pageX) => {
          start.current.left = pageX;
        });
        // Only this answer keeps the page from scrolling on Android.
        return true;
      }}
      onResponderMove={slide}
    >
      {step > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 18,
            bottom: 0,
            left: band,
            width: step,
            borderRadius: 8,
            borderBottomWidth: 4,
            borderColor: brand.yolk,
            backgroundColor: color.soft,
          }}
        />
      )}
      <View style={{ flexDirection: "row" }}>
        {columns.map((c, i) => (
          <Pressable
            key={c.day}
            accessibilityRole="button"
            accessibilityLabel={c.label}
            accessibilityState={{ selected: i === chosen, disabled: c.future }}
            disabled={c.future}
            onPress={() => choose(i)}
            style={{
              flex: 1,
              alignItems: "center",
              paddingTop: top,
              paddingBottom: 12,
            }}
          >
            <View
              style={{
                height: plot,
                width: "100%",
                alignItems: "center",
                justifyContent: "flex-end",
              }}
            >
              <Bar column={c} tall={up(c.value ?? 0)} />
              {!!c.text && (
                <View
                  style={{
                    position: "absolute",
                    left: -4,
                    right: -4,
                    bottom: above(c),
                  }}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    maxFontSizeMultiplier={1.15}
                    style={{
                      textAlign: "center",
                      fontFamily: c.value === null ? font.text : font.bold,
                      fontSize: 13,
                      lineHeight: 17,
                      color: c.value === null ? color.muted : color.ink,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {c.text}
                  </Text>
                </View>
              )}
            </View>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
              style={{
                marginTop: 7,
                fontFamily: c.value === null ? font.text : font.bold,
                fontSize: 13,
                color: c.value === null ? color.muted : color.ink,
              }}
            >
              {c.name}
            </Text>
          </Pressable>
        ))}
      </View>
      {step > 0 && (
        <Svg
          width={width}
          height={plot + 4}
          pointerEvents="none"
          style={{ position: "absolute", left: 0, top: top - 2 }}
          accessible={false}
        >
          <Line
            x1={0}
            x2={width}
            y1={plot + 2}
            y2={plot + 2}
            stroke={color.ink}
            strokeWidth={1.5}
          />
          {columns.map((c, i) =>
            // Goals can change midweek, so each day draws its own piece.
            c.target > 0 ? (
              <Line
                key={c.day}
                x1={i * step}
                x2={(i + 1) * step}
                y1={plot + 2 - up(c.target)}
                y2={plot + 2 - up(c.target)}
                stroke={color.ink}
                strokeWidth={1.5}
                strokeDasharray={[5, 4]}
              />
            ) : null,
          )}
        </Svg>
      )}
      {!!goal && (
        <Text
          pointerEvents="none"
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
          style={[
            s.label,
            { position: "absolute", right: 0, top: 0, fontSize: 13 },
          ]}
        >
          {word} {goal}
        </Text>
      )}
    </View>
  );
}
