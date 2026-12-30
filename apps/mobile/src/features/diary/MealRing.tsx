import {
  Animated,
  Image,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { amount, percentOf, totals } from "@diary/core";
import { Icon, Logo } from "../../ui/art";
import { onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";
import { useGlide } from "../../ui/useGlide";
import { useReveal } from "../../ui/useReveal";
import type { Meal } from "./model";
import { shares, spaced } from "./ring";

const Arc = Animated.createAnimatedComponent(Circle);
const radius = 100;
const length = 2 * Math.PI * radius;

function Bubble({
  meal,
  name,
  kcal,
  turn,
  size,
  scale,
  state,
  onPress,
}: {
  meal: Meal;
  name: string;
  kcal: number;
  turn: number;
  size: number;
  scale: number;
  state: "on" | "off" | "rest";
  onPress: () => void;
}) {
  const grown = useGlide(
    state === "on" ? 1.28 : state === "off" ? 0.82 : 1,
    220,
    true,
  );
  const side = size * scale;
  const target = Math.max(48, side);
  const angle = turn * 2 * Math.PI;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name + ", " + amount("energy", kcal) + " kcal"}
      accessibilityHint="Shows this meal’s share of the ring."
      accessibilityState={{ selected: state === "on" }}
      onPress={onPress}
      style={{
        position: "absolute",
        left: (120 + radius * Math.sin(angle)) * scale - target / 2,
        top: (120 - radius * Math.cos(angle)) * scale - target / 2,
        width: target,
        height: target,
        alignItems: "center",
        justifyContent: "center",
        zIndex: state === "on" ? 1 : 0,
      }}
    >
      <Animated.View
        style={{
          width: side,
          height: side,
          borderRadius: side / 2,
          borderWidth: 4 * scale,
          borderColor: brand.green,
          backgroundColor: brand.yolk,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          transform: [{ scale: grown }],
        }}
      >
        {meal.photo ? (
          <Image
            source={{ uri: "data:image/jpeg;base64," + meal.photo }}
            style={{ width: "100%", height: "100%", borderRadius: side / 2 }}
          />
        ) : (
          <Icon name="Saved" tint={brand.ink} size={side * 0.42} />
        )}
      </Animated.View>
    </Pressable>
  );
}

/** What to say about calories. An incomplete total never claims what is left. */
function energyText(
  { value, known, count }: ReturnType<typeof totals>["energy"],
  target?: number,
) {
  if (!count)
    return target
      ? {
          number: amount("energy", target),
          unit: "kcal left",
          note: "Nothing logged yet",
        }
      : undefined;
  if (value === null)
    return { number: "No data", unit: "", note: "Add it from the food label" };
  if (known < count)
    return {
      before: "At least",
      number: amount("energy", value),
      unit: "kcal",
      note: known + " of " + count + " foods known",
    };
  if (!target)
    return { number: amount("energy", value), unit: "kcal eaten", note: "" };
  const left = target - value;
  return {
    number: amount("energy", Math.abs(left)),
    unit: left < 0 ? "kcal over" : "kcal left",
    note: "of " + amount("energy", target),
  };
}

/**
 * The day's calories against the goal. Each meal is a stretch of the ring with
 * its photo at the end. A partial total or a missing goal draws no stretches.
 */
export function MealRing({
  meals,
  names,
  target,
  selected,
  select,
}: {
  meals: Meal[];
  names: Map<string, string>;
  target?: number;
  selected?: string;
  select: (id: string | undefined) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const size = width < 350 || width < 330 * fontScale ? 204 : 228;
  const scale = size / 240;
  const day = totals(meals.flatMap((m) => m.items)).energy;
  const eaten =
    day.known === day.count && day.value !== null && target
      ? day.value
      : undefined;
  const parts =
    eaten === undefined
      ? []
      : shares(
          meals.map((m) => totals(m.items).energy.value ?? 0),
          target!,
        );
  const bubble = Math.min(50, (0.92 * length) / Math.max(1, parts.length) - 4);
  const ends = spaced(
    parts.map((p) => p.from + p.part),
    (bubble + 3) / length,
  );
  const filled = parts.reduce((sum, p) => sum + p.part, 0);
  const progress = useReveal(filled);
  const chosen = meals.findIndex((m) => m.id === selected);
  const focus = parts[chosen] ? chosen : -1;
  const meal = focus >= 0 ? meals[focus]! : undefined;
  const text = meal
    ? {
        before: undefined,
        number: amount("energy", totals(meal.items).energy.value),
        unit: "kcal",
        note: names.get(meal.id) ?? "",
      }
    : energyText(day, target);
  const over = eaten !== undefined && eaten > target!;
  const percent = eaten === undefined ? 0 : percentOf(eaten, target!);
  return (
    <View style={{ width: size, height: size, alignSelf: "center" }}>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 240 240"
        accessible={false}
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={120}
          cy={120}
          r={radius}
          fill="none"
          stroke={brand.veil}
          strokeWidth={20}
          strokeDasharray={target ? undefined : [6, length / 40 - 6]}
        />
        {parts.map(({ from, part }, i) => {
          // A gap of 4 separates meals. Tiny ones keep a visible stub.
          const long = Math.max(3, part * length - (filled < 1 ? 4 : 5));
          return part > 0 ? (
            <Arc
              key={meals[i]!.id}
              cx={120}
              cy={120}
              r={radius}
              fill="none"
              stroke={over ? brand.fat : brand.yolk}
              strokeWidth={i === focus ? 28 : 20}
              opacity={focus < 0 || i === focus ? 1 : 0.3}
              rotation={from * 360}
              origin="120,120"
              strokeDasharray={[long, length]}
              strokeDashoffset={progress.interpolate({
                inputRange: [from, from + part],
                outputRange: [long, 0],
                extrapolate: "clamp",
              })}
            />
          ) : null;
        })}
      </Svg>
      <View
        pointerEvents="none"
        accessible
        accessibilityRole={eaten === undefined ? undefined : "progressbar"}
        accessibilityLabel={
          eaten === undefined
            ? undefined
            : "Energy, " +
              percent +
              "% of goal, " +
              [text?.number, text?.unit, text?.note].join(" ")
        }
        style={{
          position: "absolute",
          left: 44 * scale,
          right: 44 * scale,
          top: 0,
          bottom: 0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {text ? (
          <>
            {!!text.before && (
              <Text maxFontSizeMultiplier={1.2} style={onHeader.note}>
                {text.before}
              </Text>
            )}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
              style={{
                color: brand.white,
                fontFamily: font.heavy,
                fontSize: text.unit ? 46 : 30,
                lineHeight: text.unit ? 52 : 36,
                letterSpacing: -1.2,
                fontVariant: ["tabular-nums"],
              }}
            >
              {text.number}
            </Text>
            {!!text.unit && (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.2}
                style={{
                  color: brand.white,
                  fontFamily: font.bold,
                  fontSize: 16,
                }}
              >
                {text.unit}
              </Text>
            )}
            {!!text.note && (
              <Text
                numberOfLines={2}
                maxFontSizeMultiplier={1.2}
                style={[onHeader.note, { textAlign: "center" }]}
              >
                {text.note}
              </Text>
            )}
          </>
        ) : (
          <Logo size={72 * scale} />
        )}
      </View>
      {parts.map(({ part }, i) =>
        part > 0 ? (
          <Bubble
            key={meals[i]!.id}
            meal={meals[i]!}
            name={names.get(meals[i]!.id) ?? "Meal"}
            kcal={totals(meals[i]!.items).energy.value ?? 0}
            turn={ends[i]!}
            size={bubble}
            scale={scale}
            state={focus < 0 ? "rest" : i === focus ? "on" : "off"}
            onPress={() =>
              select(i === focus ? undefined : (meals[i]!.id as string))
            }
          />
        ) : null,
      )}
    </View>
  );
}
