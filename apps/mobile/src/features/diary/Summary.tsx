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
import { MacroBar } from "../../ui/Macros";
import { brand } from "../../ui/theme";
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
                Known for {known} of {count} foods
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Calories, the bar of where they come from, and the exact grams. */
export function Total({ values }: { values: Totals }) {
  const { value, known, count } = values.energy;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.big}>
        {value !== null && known < count && (
          <Text style={s.text}>At least </Text>
        )}
        {value === null ? "–" : amount("energy", value)}
        <Text style={[s.heading, { letterSpacing: 0 }]}> kcal</Text>
      </Text>
      <MacroBar values={values} />
    </View>
  );
}

/** The totals of one meal. */
export function Summary({
  items,
  headed = false,
}: {
  items: Snapshot[];
  /** The calories already stand above. */
  headed?: boolean;
}) {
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
      {headed ? <MacroBar values={values} /> : <Total values={values} />}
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

type FoodRow = {
  food: Snapshot;
  /** Unsure on the photo, or not on it at all. */
  note?: string;
};

/** Each food with its weight and calories. The longest bar has the most. */
export function FoodTable({
  rows,
  chosen,
  change,
}: {
  rows: FoodRow[];
  /** The food picked on the photo above. */
  chosen?: number | null;
  change: (index: number) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 320 * fontScale;
  const kcal = rows.map(({ food }) => scale(food).scaled.energy ?? null);
  const top = Math.max(1, ...kcal.map((n) => n ?? 0));
  const grams = { width: 58, textAlign: "right" } as const;
  const energy = { width: 48, textAlign: "right" } as const;
  return (
    <View>
      {!stacked && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}
        >
          <Text style={[s.note, { fontSize: 13 }, grams]}>weight</Text>
          <Text style={[s.note, { fontSize: 13 }, energy]}>kcal</Text>
        </View>
      )}
      {rows.map(({ food, note }, i) => {
        const name = shortName(food);
        const weight = display(food.amount) + " g";
        const number = amount("energy", kcal[i]!);
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={"Change " + name}
            accessibilityHint={listed(
              note,
              weight,
              kcal[i] === null ? "no calorie data" : number + " kcal",
            )}
            onPress={() => change(i)}
            style={({ pressed }) => ({
              flexDirection: "row",
              flexWrap: stacked ? "wrap" : "nowrap",
              alignItems: "center",
              columnGap: 8,
              minHeight: 48,
              paddingVertical: 6,
              borderTopWidth: i ? 1 : 0,
              borderColor: color.line,
              backgroundColor: chosen === i ? color.soft : undefined,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <View
              style={
                stacked
                  ? { width: "100%" }
                  : { flexBasis: "36%", flexShrink: 1 }
              }
            >
              <Text style={[s.label, { lineHeight: 20 }]}>{name}</Text>
              {!!note && (
                <Text style={[s.note, { fontSize: 12, lineHeight: 16 }]}>
                  {note}
                </Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 40 }}>
              <View
                style={{
                  height: 10,
                  minWidth: kcal[i] ? 2 : 0,
                  width: `${((kcal[i] ?? 0) / top) * 100}%`,
                  borderTopRightRadius: 3,
                  borderBottomRightRadius: 3,
                  backgroundColor: brand.yolk,
                }}
              />
            </View>
            <Text style={[s.note, !stacked && grams]}>{weight}</Text>
            <Text style={[s.number, !stacked && energy]}>
              {number}
              {stacked && <Text style={s.note}> kcal</Text>}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Details({ items }: { items: Snapshot[] }) {
  return (
    <View style={s.card}>
      {items.map((item, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Text style={s.heading}>{shortName(item)}</Text>
          <Text style={s.label}>For your {display(item.amount)} g</Text>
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
          <Text style={s.note}>
            {[
              item.batch
                ? "From a batch of " + display(item.basis) + " g"
                : "Worked out from values per " + display(item.basis) + " g",
              item.source
                ? "USDA food " + item.source.id + ", " + item.source.revision
                : origin(item),
            ]
              .filter(Boolean)
              .join(". ")}
            .
          </Text>
        </View>
      ))}
    </View>
  );
}
