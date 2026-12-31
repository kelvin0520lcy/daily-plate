import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import {
  amount,
  display,
  type Goals,
  guide,
  keys,
  listed,
  type Nutrient,
  nutrients,
  price,
  type Purchase,
  scale,
  shortDay,
  type Snapshot,
  totals,
} from "@diary/core";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import { GoalTrack } from "../../ui/GoalTrack";
import { Donut, MacroList } from "../../ui/Macros";
import { font } from "../../ui/theme";
import { origin, shortName } from "../catalogue/model";

type Totals = ReturnType<typeof totals>;
const limited: Nutrient[] = ["sodium", "fat", "saturatedFat", "sugar"];

export function MoreNutrients({
  open,
  toggle,
}: {
  open: boolean;
  toggle: () => void;
}) {
  const title = open ? "Hide nutrients" : "More nutrients";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ expanded: open }}
      onPress={toggle}
      style={{
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Text style={[s.label, { color: color.green }]}>{title}</Text>
      <Icon name={open ? "Less" : "Add"} tint={color.green} size={20} />
    </Pressable>
  );
}

/** One line for each nutrient, with its goal or the daily guide. */
export function NutrientRows({
  shown,
  values,
  goals,
  sodiumWeek,
}: {
  shown: Nutrient[];
  values: Totals;
  goals?: Goals;
  /** Daily sodium averaged over the last seven days that are over. */
  sodiumWeek?: { value: number; days: number; complete: boolean };
}) {
  return (
    <View style={{ gap: 14 }}>
      {shown.map((k) => {
        const { value, known, count } = values[k];
        const target =
          goals && (goals.targets[k] ?? (k === "sodium" ? 2000 : 0));
        return (
          <View key={k} style={{ gap: 1 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Text style={s.text}>{nutrients[k].label}</Text>
              <Text style={s.number}>
                {(value !== null && known < count ? "At least " : "") +
                  amount(k, value) +
                  " " +
                  nutrients[k].unit}
              </Text>
            </View>
            {!!target &&
              value !== null &&
              (known === count || value >= target) && (
                <GoalTrack
                  label={nutrients[k].label}
                  value={value}
                  target={target}
                  gentle={k === "sodium"}
                  limit={limited.includes(k)}
                />
              )}
            {goals && value !== null && (
              <Text style={s.note}>
                {guide(k, value, known === count, goals.targets)}
              </Text>
            )}
            {k === "sodium" && sodiumWeek !== undefined && (
              <Text style={s.note}>
                {sodiumWeek.complete ? "" : "At least "}
                {amount("sodium", sodiumWeek.value)} mg a day on average over
                the last week, from {sodiumWeek.days} days
              </Text>
            )}
            {known < count && (
              <Text style={s.note}>
                {known} of {count} known
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Calories inside a ring of where they come from, and the macros beside it. */
export function Total({
  values,
  extra,
}: {
  values: ReturnType<typeof totals>;
  extra?: "sodium"[];
}) {
  const { width, fontScale } = useWindowDimensions();
  const { value, known, count } = values.energy;
  const partial = value !== null && known < count;
  // A card inside the page leaves less room than the page itself.
  const size = width < 340 * fontScale ? 104 : 136;
  const stacked = width < 290 * fontScale;
  return (
    <View
      style={{
        flexDirection: stacked ? "column" : "row",
        alignItems: "center",
        gap: stacked ? 14 : 20,
      }}
    >
      <Donut values={values} size={size}>
        <View
          accessible
          accessibilityLabel={
            (partial ? "At least " : "") + amount("energy", value) + " kcal"
          }
          style={{ width: size * 0.58, alignItems: "center" }}
        >
          {partial && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
              style={[s.note, { fontSize: 13, lineHeight: 16 }]}
            >
              At least
            </Text>
          )}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.1}
            style={{
              fontFamily: font.heavy,
              fontSize: 26,
              lineHeight: 31,
              color: color.ink,
              fontVariant: ["tabular-nums"],
            }}
          >
            {amount("energy", value)}
          </Text>
          <Text
            maxFontSizeMultiplier={1.1}
            style={[s.note, { lineHeight: 17 }]}
          >
            kcal
          </Text>
        </View>
      </Donut>
      <View style={stacked ? { width: "100%" } : { flex: 1 }}>
        <MacroList values={values} extra={extra} />
      </View>
    </View>
  );
}

/** The totals of one meal. */
export function Summary({ items }: { items: Snapshot[] }) {
  const [expanded, toggle] = useState(false);
  const values = totals(items);
  const { value, known, count } = values.energy;
  const partial = value !== null && known < count;
  const rest = keys
    .slice(2)
    .filter(
      (k, i) =>
        (!i && values[k].known > 0 && values[k].known < values[k].count) ||
        (expanded && values[k].known > 0),
    );
  return (
    <View style={{ gap: 8 }}>
      <Total values={values} />
      {partial && (
        <Text style={s.note}>
          Calories known for {known} of {count} foods
        </Text>
      )}
      <MoreNutrients open={expanded} toggle={() => toggle(!expanded)} />
      {rest.length > 0 && <NutrientRows shown={rest} values={values} />}
    </View>
  );
}

export function Bill({
  purchase,
  stall,
  source,
}: {
  source?: string;
  purchase?: Purchase;
  stall?: string;
}) {
  return (
    <Text style={s.text}>
      {listed(
        stall,
        price(purchase),
        purchase?.kind === "paid" && shortDay(purchase.date),
        source,
      )}
    </Text>
  );
}

/** Each food with its share of the calories, largest bar for the largest. */
export function FoodBars({ items }: { items: Snapshot[] }) {
  const kcal = items.map((item) => scale(item).scaled.energy ?? null);
  const top = Math.max(1, ...kcal.map((n) => n ?? 0));
  return (
    <View>
      {items.map((item, i) => (
        <View
          key={i}
          accessible
          style={{
            flexDirection: "row",
            alignItems: "center",
            columnGap: 12,
            paddingVertical: 11,
            borderTopWidth: i ? 1 : 0,
            borderColor: color.line,
          }}
        >
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={s.text}>{shortName(item)}</Text>
            <View
              style={{
                height: 5,
                borderRadius: 3,
                backgroundColor: color.soft,
              }}
            >
              <View
                style={{
                  height: 5,
                  borderRadius: 3,
                  width: `${((kcal[i] ?? 0) / top) * 100}%`,
                  backgroundColor: color.orange,
                }}
              />
            </View>
          </View>
          <Text style={[s.text, { color: color.muted }]}>
            {display(item.amount)} g
          </Text>
          <Text style={[s.number, { minWidth: 76, textAlign: "right" }]}>
            {amount("energy", kcal[i]!)} kcal
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Details({ items }: { items: Snapshot[] }) {
  return (
    <View style={s.card}>
      {items.map((item, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Text style={s.heading}>{shortName(item)}</Text>
          <Text style={s.note}>
            {item.amount} g eaten. {item.batch ? "Batch" : "Label values"} per{" "}
            {item.basis} g.
          </Text>
          {item.source && (
            <Text style={s.note}>
              USDA food {item.source.id}, {item.source.revision}
            </Text>
          )}
          {!item.source && !!origin(item) && (
            <Text style={s.note}>{origin(item)}</Text>
          )}
          <Text style={s.text}>
            {keys
              .filter((k) => item.scaled[k] !== undefined)
              .map(
                (k) =>
                  nutrients[k].label +
                  " " +
                  amount(k, item.scaled[k]!) +
                  " " +
                  nutrients[k].unit,
              )
              .join(", ")}
          </Text>
        </View>
      ))}
    </View>
  );
}
