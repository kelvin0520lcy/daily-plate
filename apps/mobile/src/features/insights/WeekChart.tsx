import { useRef, useState } from "react";
import {
  Animated,
  type GestureResponderEvent,
  Pressable,
  Text,
  View,
} from "react-native";
import Svg, { Defs, Line, Path, Pattern, Rect } from "react-native-svg";
import { color, styles as s } from "../../ui/controls";
import { font } from "../../ui/theme";
import { useGlide } from "../../ui/useGlide";

export type Column = {
  day: string;
  name: string;
  /** Read aloud for this day. */
  label: string;
  value: number | null;
  /** Under the day name, such as "1,861" or "None". */
  text: string;
  /** In the bubble when this day is chosen. */
  bubble: string;
  partial: boolean;
  target: number;
  future: boolean;
  /** The day's meals, largest first. */
  parts: number[];
};

const plot = 142;
const top = 46;
const goalWidth = 54;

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

function Bar({
  column,
  tall,
  on,
}: {
  column: Column;
  tall: number;
  on: boolean;
}) {
  const height = useGlide(tall, 300);
  const width = useGlide(on ? 34 : 27, 200);
  const sum = column.parts.reduce((a, b) => a + b, 0);
  if (column.value === null)
    return (
      <Text style={[s.note, { textAlign: "center" }]}>
        {column.future ? "" : "–"}
      </Text>
    );
  return (
    <Animated.View style={{ height, width, maxWidth: "92%", minHeight: 4 }}>
      {column.partial ? (
        <Stripes />
      ) : on && column.parts.length > 1 && sum > 0 ? (
        <View style={{ flex: 1, gap: 2 }}>
          {[...column.parts.keys()].reverse().map((i) => (
            <View
              key={i}
              style={{
                flex: Math.max(0.02, column.parts[i]! / sum),
                borderRadius: 7,
                backgroundColor: color.meals[Math.min(3, i)],
              }}
            />
          ))}
        </View>
      ) : (
        <View
          style={{
            flex: 1,
            borderRadius: 7,
            backgroundColor: on ? color.bar : color.barSoft,
          }}
        />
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
  /** Written beside the line, when the whole week shares one goal. */
  goal?: string;
  word: string;
  /** The least that a full height stands for. */
  floor: number;
}) {
  const [width, setWidth] = useState(0);
  const start = useRef({ x: 0, y: 0, left: 0 });
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const across = Math.max(0, width - (goal ? goalWidth : 0));
  const step = across / 7;
  const most = Math.max(
    floor,
    ...columns.map((c) => Math.max(c.value ?? 0, c.target * 1.12)),
  );
  const up = (value: number) => (value / most) * plot;
  const band = useGlide(chosen * step, 200);
  const bubbleWidth = 118;
  const bubble = useGlide(
    Math.max(
      0,
      Math.min(across - bubbleWidth, (chosen + 0.5) * step - bubbleWidth / 2),
    ),
    200,
  );
  function slide({ nativeEvent }: GestureResponderEvent) {
    if (!step) return;
    const index = Math.floor((nativeEvent.pageX - start.current.left) / step);
    const next = Math.max(0, Math.min(6, index));
    if (next !== chosen && !columns[next]!.future) choose(next);
  }
  const day = columns[chosen]!;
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
        <>
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 42,
              bottom: 0,
              left: band,
              width: step,
              borderRadius: 17,
              backgroundColor: color.soft,
            }}
          />
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: bubble,
              top: 2,
              width: bubbleWidth,
              height: 34,
              borderRadius: 17,
              paddingHorizontal: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: color.green,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              style={{
                fontFamily: font.bold,
                fontSize: 15,
                color: color.paper,
              }}
            >
              {day.bubble}
            </Text>
          </Animated.View>
        </>
      )}
      <View style={{ width: goal ? across : "100%", flexDirection: "row" }}>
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
              paddingBottom: 9,
              opacity: c.future ? 0.45 : 1,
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
              <Bar column={c} tall={up(c.value ?? 0)} on={i === chosen} />
            </View>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              style={{
                marginTop: 6,
                fontFamily: i === chosen ? font.bold : font.text,
                fontSize: 13,
                color: color.ink,
              }}
            >
              {c.name}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              style={{
                fontFamily: i === chosen ? font.bold : font.text,
                fontSize: 12,
                color: color.ink,
                fontVariant: ["tabular-nums"],
              }}
            >
              {c.text}
            </Text>
          </Pressable>
        ))}
      </View>
      {step > 0 && (
        <Svg
          width={across}
          height={plot + 4}
          pointerEvents="none"
          style={{ position: "absolute", left: 0, top: top - 2 }}
          accessible={false}
        >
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
                strokeWidth={1.8}
                strokeDasharray={[5, 4]}
              />
            ) : null,
          )}
        </Svg>
      )}
      {!!goal && step > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: across + 6,
            width: goalWidth - 6,
            top: Math.max(
              0,
              top + plot - up(day.target || columns[0]!.target) - 9,
            ),
          }}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.2}
            style={[s.label, { fontSize: 13, lineHeight: 17 }]}
          >
            {goal}
          </Text>
          <Text
            maxFontSizeMultiplier={1.2}
            style={[s.note, { fontSize: 13, lineHeight: 16 }]}
          >
            {word}
          </Text>
        </View>
      )}
    </View>
  );
}
