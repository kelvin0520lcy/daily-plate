import type { ReactNode } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { amount, nutrients, type totals } from "@diary/core";
import { Donut, energySplit, MacroList } from "../../../ui/Macros";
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
  const { width, fontScale } = useWindowDimensions();
  const size = width < 340 * fontScale ? 104 : 126;
  const stacked = width < 290 * fontScale;
  return (
    <View style={{ gap: 10 }}>
      {children}
      <View
        style={{
          flexDirection: stacked ? "column" : "row",
          alignItems: "center",
          gap: 18,
        }}
      >
        <View style={[{ gap: 8 }, stacked ? { width: "100%" } : { flex: 1 }]}>
          <View>
            {t.energy.value !== null && t.energy.known < count && (
              <Text style={s.note}>At least</Text>
            )}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              style={s.big}
            >
              {amount("energy", t.energy.value)}
              <Text style={[s.heading, { letterSpacing: 0 }]}> kcal</Text>
            </Text>
            <Text accessibilityLiveRegion="polite" style={s.note}>
              {valid
                ? "About " + Math.round(grams) + " g in total"
                : "Check portions"}
            </Text>
          </View>
          {valid && <MacroList values={t} />}
        </View>
        {valid && energySplit(t) && (
          <View style={{ alignItems: "center", gap: 4 }}>
            <Donut values={t} size={size} />
            <Text
              style={[
                s.note,
                { fontSize: 13, textAlign: "center" },
                !stacked && { maxWidth: size + 10 },
              ]}
            >
              Where the calories come from
            </Text>
          </View>
        )}
      </View>
      {(partial || !cloud) && (
        <Text style={s.note}>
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
            backgroundColor: color.soft,
          }}
        >
          <Text style={s.note}>{nutrients[k].label}</Text>
          <Text style={s.number}>
            {t[k].known < count ? "At least " : ""}
            {amount(k, t[k].value)} {nutrients[k].unit}
          </Text>
        </View>
      ))}
    </View>
  );
}
