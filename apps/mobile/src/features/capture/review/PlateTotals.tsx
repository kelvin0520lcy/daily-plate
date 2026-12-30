import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { amount, nutrients, type totals } from "@diary/core";
import { Macros } from "../../../ui/Macros";
import { color, styles as s } from "../../../ui/controls";

export function PlateTotals({
  totals: t,
  count,
  valid,
  grams,
  cloud,
  children,
}: {
  totals: ReturnType<typeof totals>;
  count: number;
  valid: boolean;
  grams: number;
  cloud: boolean;
  children?: ReactNode;
}) {
  const partial =
    !valid || t.energy.known !== count || t.protein.known !== count;
  return (
    <View
      style={{
        gap: 14,
        backgroundColor: color.green,
        padding: 18,
        borderRadius: 24,
        borderBottomLeftRadius: 5,
      }}
    >
      {children}
      <View style={{ gap: 2 }}>
        <Text
          style={{
            color: color.paper,
            fontFamily: "Condensed",
            fontSize: 40,
            lineHeight: 46,
            fontVariant: ["tabular-nums"],
          }}
        >
          {amount("energy", t.energy.value)} kcal
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[s.note, { color: "#F1F5FF" }]}
        >
          {valid
            ? "About " + Math.round(grams) + " g in total"
            : "Check portions"}
        </Text>
      </View>
      {valid && <Macros values={t} />}
      {(partial || !cloud) && (
        <Text style={[s.note, { color: "#F1F5FF" }]}>
          {partial
            ? "These totals are incomplete. Check the missing values."
            : "Based on typical portions, not measured from the photo."}
        </Text>
      )}
    </View>
  );
}

/** Sodium, fibre, sugar and saturated fat as label and value pairs. */
export function MinorNutrients({
  totals: t,
  count,
}: {
  totals: ReturnType<typeof totals>;
  count: number;
}) {
  const shown = (["sodium", "fibre", "sugar", "saturatedFat"] as const).filter(
    (k) => t[k].known,
  );
  if (!shown.length) return null;
  return (
    <View style={[s.row, { alignItems: "stretch", gap: 8 }]}>
      {shown.map((k) => (
        <View
          key={k}
          accessible
          style={{
            flexGrow: 1,
            flexBasis: 140,
            gap: 1,
            borderRadius: 16,
            paddingVertical: 10,
            paddingHorizontal: 14,
            backgroundColor: "#F7EFD9",
          }}
        >
          <Text style={s.note}>{nutrients[k].label}</Text>
          <Text style={s.number}>
            {amount(k, t[k].value)} {nutrients[k].unit}
            {t[k].known !== count ? " or more" : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}
