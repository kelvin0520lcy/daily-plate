import { amount, nutrients, type Goals, type totals } from "@diary/core";
import type { ReactNode } from "react";
import {
  Animated,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { styles as s } from "./controls";
import { brand, color, font } from "./theme";
import { useReveal } from "./useReveal";

type Totals = ReturnType<typeof totals>;
export const macros = ["protein", "carbs", "fat"] as const;
const energyPerGram = { protein: 4, carbs: 4, fat: 9 };
const short = (k: keyof Totals) =>
  k === "carbs" ? "Carbs" : nutrients[k].label;

function Bar({
  ratio,
  ink,
  over,
}: {
  ratio: number;
  ink: string;
  over: boolean;
}) {
  const progress = useReveal(Math.min(1, ratio));
  return (
    <View
      style={{
        height: 6,
        borderRadius: 3,
        backgroundColor: brand.veil,
        marginVertical: 3,
      }}
    >
      <Animated.View
        testID="goal-bar"
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: ink,
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
        }}
      />
      {over && (
        // Where the limit sits once the bar has passed it.
        <View
          style={{
            position: "absolute",
            top: -3,
            left: 100 / ratio + "%",
            width: 2,
            height: 12,
            backgroundColor: brand.white,
          }}
        />
      )}
    </View>
  );
}

/** Protein, carbs, fat and sodium against their goals, on the green header. */
export function GoalBars({
  values,
  goals,
  sodium,
  openSodium,
}: {
  values: Totals;
  goals: Goals;
  /** Sodium joins the row when it is chosen for Today. */
  sodium: boolean;
  openSodium: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const keys = [
    ...macros.filter((k) => k === "protein" || values[k].known > 0),
    ...(sodium && values.sodium.known > 0 ? (["sodium"] as const) : []),
  ];
  // Four columns, or two rows of two when the text needs the space.
  const paired = keys.length > 3 && width < 340 * fontScale;
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: paired ? "wrap" : "nowrap",
        columnGap: 14,
        rowGap: 12,
      }}
    >
      {keys.map((k) => {
        const { value, known, count } = values[k];
        const limit = k === "sodium";
        const target = goals.targets[k] ?? (limit ? 2000 : undefined);
        const partial = known < count && value !== null;
        const over = !!target && value !== null && value > target;
        // Missing values can only add to an amount that is already over.
        const passed = over && k !== "protein";
        const excess = passed
          ? (partial ? "At least " : "") +
            amount(k, value - target) +
            " " +
            nutrients[k].unit +
            " over"
          : "";
        const ink = limit
          ? brand.yolk
          : brand[k as Exclude<typeof k, "sodium">];
        const column = { flex: paired ? undefined : 1, minWidth: 0 } as const;
        const inside: ReactNode = (
          <>
            <Text style={[s.note, { fontSize: 13, color: brand.soft }]}>
              {short(k)}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                color: brand.white,
                fontFamily: font.display,
                fontSize: 19,
                lineHeight: 25,
                fontVariant: ["tabular-nums"],
              }}
            >
              {value === null ? "No data" : amount(k, value)}
              {value !== null && (
                <Text style={{ fontFamily: font.semi, fontSize: 14 }}>
                  {" " + nutrients[k].unit}
                </Text>
              )}
            </Text>
            {!!target && (
              <Bar
                // With some values missing, this is the least it can be.
                ratio={(value ?? 0) / target}
                ink={ink}
                over={limit && over}
              />
            )}
            <Text
              numberOfLines={partial ? 2 : 1}
              adjustsFontSizeToFit={known === count}
              style={[
                s.note,
                {
                  fontSize: 12,
                  lineHeight: 16,
                  color: limit && over ? brand.yolk : brand.soft,
                },
              ]}
            >
              {partial
                ? excess || known + " of " + count + " known"
                : !target
                  ? ""
                  : passed
                    ? excess
                    : value !== null && value >= target && k === "protein"
                      ? "Goal met"
                      : "of " + amount(k, target) + " " + nutrients[k].unit}
            </Text>
          </>
        );
        return limit ? (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={
              "Sodium " +
              amount(k, value) +
              " mg, limit " +
              amount(k, target ?? null) +
              " mg" +
              (excess && ", " + excess.toLowerCase())
            }
            accessibilityHint="Shows the other nutrients."
            onPress={openSodium}
            style={[column, paired && { flexBasis: "45%", flexGrow: 1 }]}
          >
            {inside}
          </Pressable>
        ) : (
          <View
            key={k}
            accessible
            style={[column, paired && { flexBasis: "45%", flexGrow: 1 }]}
          >
            {inside}
          </View>
        );
      })}
    </View>
  );
}

/** Calories from protein, carbs and fat. Undefined unless all three are known. */
export function energySplit(values: Totals) {
  if (macros.some((k) => values[k].value === null)) return;
  const parts = macros.map((k) => values[k].value! * energyPerGram[k]);
  const sum = parts.reduce((a, b) => a + b, 0);
  return sum > 0 ? parts.map((n) => n / sum) : undefined;
}

function slice(from: number, to: number, outer: number, inner: number) {
  const at = (turn: number, r: number) =>
    [
      50 + r * Math.sin(turn * 2 * Math.PI),
      50 - r * Math.cos(turn * 2 * Math.PI),
    ].join(" ");
  const large = to - from > 0.5 ? 1 : 0;
  return `M${at(from, outer)}A${outer} ${outer} 0 ${large} 1 ${at(to, outer)}L${at(to, inner)}A${inner} ${inner} 0 ${large} 0 ${at(from, inner)}Z`;
}

/** Where the calories come from, as a ring with room for a number inside. */
export function Donut({
  values,
  size,
  children,
}: {
  values: Totals;
  size: number;
  children?: ReactNode;
}) {
  const split = energySplit(values);
  const inks = macros.map((k) => color[k]);
  const starts = split?.map((_, i) =>
    split.slice(0, i).reduce((sum, n) => sum + n, 0),
  );
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        style={{ position: "absolute" }}
        accessible={false}
      >
        {split ? (
          split.map((part, i) =>
            // Below this a slice would be thinner than the gap beside it.
            part > 0.012 ? (
              <Path
                key={macros[i]}
                d={slice(
                  starts![i]! + (part < 0.98 ? 0.004 : 0),
                  Math.min(starts![i]! + part - 0.004, starts![i]! + 0.9999),
                  49,
                  children ? 33 : 30,
                )}
                fill={inks[i]}
              />
            ) : null,
          )
        ) : (
          <Path
            d={
              slice(0, 0.5, 49, children ? 33 : 30) +
              slice(0.5, 1, 49, children ? 33 : 30)
            }
            fill={color.track}
          />
        )}
      </Svg>
      {children}
    </View>
  );
}

/** One thin bar split into protein, carbs and fat. */
export function SplitBar({
  values,
  height = 8,
}: {
  values: Totals;
  height?: number;
}) {
  const split = energySplit(values);
  if (!split) return null;
  return (
    <View style={{ flexDirection: "row", gap: 2, height }}>
      {split.map((part, i) => (
        <View
          key={macros[i]}
          style={{
            flex: Math.max(part, 0.01),
            borderRadius: height / 2,
            backgroundColor: color[macros[i]!],
          }}
        />
      ))}
    </View>
  );
}

export function Dot({ ink }: { ink: string }) {
  return (
    <View
      style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: ink }}
    />
  );
}

/** Exact grams beside the colours used in the ring and bars. */
export function MacroList({
  values,
  extra = [],
}: {
  values: Totals;
  extra?: ("sodium" | "fibre")[];
}) {
  return (
    <View style={{ gap: 7 }}>
      {[...macros, ...extra]
        .filter((k) => k === "protein" || values[k].known > 0)
        .map((k) => {
          const { value, known, count } = values[k];
          const partial = value !== null && known < count;
          return (
            <View
              key={k}
              accessible
              style={{
                flexDirection: "row",
                // "At least" can take the room of the name on a small phone.
                flexWrap: partial ? "wrap" : "nowrap",
                alignItems: "center",
                columnGap: 8,
              }}
            >
              <Dot
                ink={
                  k === "protein" || k === "carbs" || k === "fat"
                    ? color[k]
                    : "transparent"
                }
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                maxFontSizeMultiplier={1.15}
                style={[
                  s.text,
                  partial ? { flexGrow: 1 } : { flex: 1 },
                  { color: color.muted },
                ]}
              >
                {short(k)}
              </Text>
              <Text
                maxFontSizeMultiplier={1.15}
                style={[
                  s.number,
                  { fontSize: 16 },
                  partial && { marginLeft: "auto" },
                ]}
              >
                {value === null
                  ? "No data"
                  : (partial ? "At least " : "") +
                    amount(k, value) +
                    " " +
                    nutrients[k].unit}
              </Text>
            </View>
          );
        })}
    </View>
  );
}

/** Names the colours of a split bar. */
export function MacroKey({ values }: { values: Totals }) {
  if (!energySplit(values)) return null;
  return (
    <View
      accessible
      accessibilityLabel={macros
        .map((k) => amount(k, values[k].value) + " grams " + short(k))
        .join(", ")}
      style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16 }}
    >
      {macros.map((k) => (
        <View
          key={k}
          style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Dot ink={color[k]} />
          <Text style={s.note}>
            {short(k)} {amount(k, values[k].value)} g
          </Text>
        </View>
      ))}
    </View>
  );
}
