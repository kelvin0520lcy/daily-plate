import { GoalTrack } from "../../ui/GoalTrack";
import { useState } from "react";
import { shortName } from "../catalogue/model";
import { Pressable, Text, View } from "react-native";
import {
  guide,
  totals,
  keys,
  nutrients,
  amount,
  shortDay,
  price,
  type Goals,
  type Snapshot,
  type Purchase,
  listed,
} from "@diary/core";
import { color, styles as s, Action } from "../../ui/controls";
import { PlateMeter } from "./PlateMeter";

export function Summary({
  items,
  goals,
  setGoal,
  estimate,
  sodiumWeek,
}: {
  items: Snapshot[];
  goals?: Goals;
  setGoal?: () => void;
  estimate?: () => void;
  /** Daily sodium averaged over the last seven days. */
  sodiumWeek?: { value: number; complete: boolean };
}) {
  const [expanded, toggle] = useState(false);
  const values = totals(items);
  const shown = keys.filter(
    (k, i) =>
      i < 2 ||
      (!!items.length &&
        (goals
          ? (goals.pins.includes(k) && values[k].known > 0) || expanded
          : (i === 2 &&
              values[k].known > 0 &&
              values[k].known < values[k].count) ||
            (expanded && values[k].known))),
  );
  return (
    <View style={{ gap: 9 }}>
      <PlateMeter
        values={values}
        goals={goals}
        setGoal={setGoal}
        estimate={estimate}
      />
      {!goals && (
        <Action
          title={expanded ? "Hide nutrients" : "More nutrients"}
          kind="light"
          onPress={() => toggle(!expanded)}
        />
      )}
      {shown.length > 2 && (
        <View style={[s.row, { gap: 6, alignItems: "stretch" }]}>
          {shown.slice(2).map((k) => {
            const { value, known, count } = values[k];
            return (
              <View
                key={k}
                style={{
                  flexGrow: 1,
                  flexBasis: 155,
                  backgroundColor: "#F7EFD9",
                  borderRadius: 18,
                  padding: 14,
                  gap: 3,
                }}
              >
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Text style={s.label}>{nutrients[k].label}</Text>
                  <Text style={s.number}>
                    {amount(k, value) + " " + nutrients[k].unit}
                  </Text>
                </View>
                {goals && value !== null && known === count && (
                  <GoalTrack
                    label={nutrients[k].label}
                    value={value}
                    target={goals.targets[k] ?? (k === "sodium" ? 2000 : 0)}
                    gentle={k === "sodium"}
                    limit={["sodium", "fat", "saturatedFat", "sugar"].includes(
                      k,
                    )}
                  />
                )}
                {goals && value !== null && (
                  <Text style={[s.note, { color: color.ink }]}>
                    {guide(k, value, known === count, goals.targets)}
                  </Text>
                )}
                {k === "sodium" && sodiumWeek !== undefined && (
                  <Text style={s.label}>
                    7-day average{sodiumWeek.complete ? " " : " at least "}
                    {amount("sodium", sodiumWeek.value)} mg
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
      )}
      {goals && !!items.length && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? "Hide nutrients" : "More nutrients"}
            accessibilityState={{ expanded }}
            onPress={() => toggle(!expanded)}
            style={[
              s.row,
              {
                minHeight: 48,
                justifyContent: "space-between",
                paddingHorizontal: 6,
              },
            ]}
          >
            <Text style={[s.label, { color: color.green }]}>
              {expanded ? "Hide nutrients" : "More nutrients"}
            </Text>
            <Text style={{ fontSize: 23, color: color.green }}>
              {expanded ? "−" : "+"}
            </Text>
          </Pressable>
          {expanded && (
            <Text style={s.note}>
              Daily adult guides from HealthHub Singapore and WHO. Limits are
              ceilings. A dash means no data. Your goals take priority. Set
              personal targets in Edit goals.
            </Text>
          )}
        </>
      )}
    </View>
  );
}
export function Bill({
  purchase,
  stall,
}: {
  purchase?: Purchase;
  stall?: string;
}) {
  return (
    <Text style={s.text}>
      {listed(
        stall,
        price(purchase),
        purchase?.kind === "paid" && shortDay(purchase.date),
      )}
    </Text>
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
