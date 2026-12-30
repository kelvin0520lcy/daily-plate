import { useEffect, useRef, useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { display } from "@diary/core";
import { color } from "../../../ui/controls";
import { font } from "../../../ui/theme";

const marks = [
  ["Half", 0.5],
  ["¾", 0.75],
  ["All", 1],
] as const;
/** Width of the whole serving on the ruler. */
const reach = 320;

/** Even steps that suit the size of the serving. */
export function rulerSteps(whole: number) {
  const tick = whole >= 160 ? 10 : whole >= 80 ? 5 : whole >= 40 ? 2 : 1;
  return { tick, fine: whole >= 160 ? 5 : whole >= 40 ? 2 : 1 };
}

/** The grams under the pointer. Close to a mark, the mark wins. */
export function rulerGrams(x: number, whole: number, most: number) {
  const scale = reach / whole;
  const grams = x / scale;
  for (const [, part] of marks)
    if (Math.abs(part * whole - grams) * scale < 8)
      return Math.round(part * whole * 10) / 10;
  const { fine } = rulerSteps(whole);
  return Math.min(most, Math.max(fine, Math.round(grams / fine) * fine));
}

/**
 * A ruler that slides under a fixed pointer. It is a plain sideways list, so
 * the phone itself handles the movement and still lets the page scroll.
 */
export function GramRuler({
  name,
  grams,
  whole,
  change,
}: {
  name: string;
  grams: number;
  whole: number;
  change: (grams: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // True from the first touch until the ruler rests, so that it never chases
  // the value it has just reported.
  const held = useRef(false);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scale = reach / whole;
  const [most, setMost] = useState(() => Math.max(whole * 1.5, grams));
  if (grams > most) setMost(grams);
  const { tick, fine } = rulerSteps(whole);
  const x = grams * scale;
  useEffect(() => {
    if (width && !held.current) list.current?.scrollTo({ x, animated: true });
  }, [width, x]);
  useEffect(() => () => clearTimeout(rest.current), []);
  function settle(position: number) {
    held.current = false;
    list.current?.scrollTo({
      x: rulerGrams(position, whole, most) * scale,
      animated: true,
    });
  }
  function follow({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!held.current) return;
    const next = rulerGrams(nativeEvent.contentOffset.x, whole, most);
    if (next !== grams) change(next);
  }
  const long = most * scale;
  const count = Math.floor(most / tick);
  const ticks = (every: number, from: number, to: number) =>
    Array.from({ length: Math.floor(count / every) + 1 }, (_, i) => {
      const at = i * every * tick * scale + 1;
      return `M${at.toFixed(1)} ${from}V${to}`;
    }).join("");
  return (
    <View
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{ height: 92 }}
    >
      <ScrollView
        ref={list}
        testID="gram-ruler"
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x, y: 0 }}
        onScrollBeginDrag={() => {
          clearTimeout(rest.current);
          held.current = true;
        }}
        onScroll={follow}
        onScrollEndDrag={({ nativeEvent }) => {
          const at = nativeEvent.contentOffset.x;
          // No glide follows a slow release, so this is where it rests.
          clearTimeout(rest.current);
          rest.current = setTimeout(() => settle(at), 90);
        }}
        onMomentumScrollBegin={() => clearTimeout(rest.current)}
        onMomentumScrollEnd={({ nativeEvent }) => {
          if (held.current) settle(nativeEvent.contentOffset.x);
        }}
        contentContainerStyle={{ paddingHorizontal: width / 2 }}
      >
        <View style={{ width: long, height: 92 }}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={"Weight of " + name}
            accessibilityValue={{ text: display(grams) + " grams" }}
            accessibilityActions={[
              { name: "increment" },
              { name: "decrement" },
            ]}
            onAccessibilityAction={({ nativeEvent }) =>
              change(
                Math.max(
                  fine,
                  grams +
                    (nativeEvent.actionName === "increment" ? 1 : -1) * tick,
                ),
              )
            }
            style={{ width: long, height: 42 }}
          >
            <Svg width={long + 3} height={42} accessible={false}>
              <Path d={ticks(1, 12, 28)} stroke={color.edge} strokeWidth={2} />
              <Path d={ticks(5, 12, 38)} stroke={color.muted} strokeWidth={2} />
            </Svg>
          </View>
          {marks.map(([label, part]) => {
            const value = Math.round(part * whole * 10) / 10;
            const on = Math.abs(value - grams) < 0.05;
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label + " " + name}
                accessibilityState={{ selected: on }}
                onPress={() => change(value)}
                style={{
                  position: "absolute",
                  left: part * reach - 32,
                  top: 42,
                  width: 64,
                  height: 48,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  key={on ? "on" : "off"}
                  style={{
                    minWidth: 52,
                    minHeight: 34,
                    borderRadius: 17,
                    borderWidth: 1.5,
                    borderColor: color.green,
                    backgroundColor: on ? color.green : color.paper,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={{
                      fontFamily: font.bold,
                      fontSize: 14,
                      color: on ? color.paper : color.green,
                    }}
                  >
                    {label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: width / 2 - 2,
          top: 2,
          width: 5,
          height: 38,
          borderRadius: 3,
          backgroundColor: color.orange,
        }}
      />
    </View>
  );
}
