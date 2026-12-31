import { type ReactNode, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { amount, nutrients, type totals } from "@diary/core";
import { MacroBar } from "../../../ui/Macros";
import { color, styles as s } from "../../../ui/controls";
import { font } from "../../../ui/theme";

/** What the dish is and what is in it, right under the photo. */
export function PlateTotals({
  title,
  source,
  changeDish,
  totals: t,
  count,
  valid,
  grams,
  cloud,
  children,
}: {
  title: string;
  /** Where the estimate came from. */
  source: string;
  /** Opens under the name, for a dish that was read wrongly. */
  changeDish?: ReactNode;
  totals: ReturnType<typeof totals>;
  count: number;
  valid: boolean;
  grams: number;
  cloud: boolean;
  children?: ReactNode;
}) {
  const [changing, change] = useState(false);
  const partial =
    !valid || t.energy.known !== count || t.protein.known !== count;
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          columnGap: 14,
        }}
      >
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}>
          {!!title && (
            <Text accessibilityRole="header" style={s.title}>
              {title}
            </Text>
          )}
          {changeDish && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: changing }}
              onPress={() => change(!changing)}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text
                style={[
                  s.label,
                  { fontFamily: font.bold, color: color.green, fontSize: 14 },
                ]}
              >
                {changing ? "Keep this dish" : "Not this dish?"}
              </Text>
            </Pressable>
          )}
        </View>
        <View style={{ alignItems: "flex-end", marginLeft: "auto" }}>
          {t.energy.value !== null && t.energy.known < count && (
            <Text style={s.note}>At least</Text>
          )}
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            style={[s.big, { lineHeight: 42 }]}
          >
            {amount("energy", t.energy.value)}
          </Text>
          <Text style={[s.note, { fontSize: 13 }]}>kcal, estimated</Text>
        </View>
      </View>
      {changing && changeDish}
      {children}
      {valid && <MacroBar values={t} />}
      <Text accessibilityLiveRegion="polite" style={s.note}>
        <Text>
          {valid
            ? "About " + Math.round(grams) + " g in total"
            : "Check portions"}
        </Text>
        . <Text>{source}</Text>.
      </Text>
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
            borderRadius: 10,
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
