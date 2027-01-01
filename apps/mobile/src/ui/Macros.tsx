import { amount, nutrients, type Goals, type totals } from "@diary/core";
import type { ReactNode } from "react";
import {
  Animated,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { styles as s } from "./controls";
import { color, font } from "./theme";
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
        backgroundColor: color.rim,
        marginVertical: 4,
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
            backgroundColor: color.ink,
          }}
        />
      )}
    </View>
  );
}

/** Protein, carbs, fat and sodium against their goals. */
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
        const ink = color[k];
        const column = { flex: paired ? undefined : 1, minWidth: 0 } as const;
        const inside: ReactNode = (
          <>
            <Text style={[s.note, { fontSize: 13, lineHeight: 18 }]}>
              {short(k)}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                color: color.ink,
                fontFamily: font.heavy,
                fontSize: 18,
                lineHeight: 23,
                fontVariant: ["tabular-nums"],
              }}
            >
              {value === null ? "No data" : amount(k, value)}
              {value !== null && (
                <Text style={{ fontFamily: font.semi, fontSize: 12 }}>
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
                  color: limit && over ? color.ink : color.muted,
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

/**
 * Where the calories come from, as one bar, with the exact grams under it. The
 * bar needs all three values. The grams are shown as far as they are known.
 */
export function MacroBar({ values }: { values: Totals }) {
  const split = energySplit(values);
  return (
    <View style={{ gap: 7 }}>
      {split && (
        <View style={{ flexDirection: "row", gap: 3, height: 10 }}>
          {split.map((part, i) => (
            <View
              key={macros[i]}
              style={{
                flex: Math.max(part, 0.01),
                backgroundColor: color[macros[i]!],
              }}
            />
          ))}
        </View>
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: split ? "space-between" : "flex-start",
          columnGap: 14,
          rowGap: 3,
        }}
      >
        {macros
          .filter((k) => k === "protein" || values[k].known > 0)
          .map((k) => {
            const { value, known, count } = values[k];
            return (
              <View
                key={k}
                accessible
                style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
              >
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 2,
                    backgroundColor: color[k],
                  }}
                />
                <Text style={[s.note, { fontSize: 13 }]}>{short(k)}</Text>
                <Text
                  style={{
                    fontFamily: font.heavy,
                    fontSize: 15,
                    color: color.ink,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {value === null
                    ? "No data"
                    : (known < count ? "At least " : "") +
                      amount(k, value) +
                      " g"}
                </Text>
              </View>
            );
          })}
      </View>
    </View>
  );
}
