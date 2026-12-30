import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { amount, display, nutrients, type totals } from "@diary/core";
import { color, styles as s } from "../../../ui/controls";

export function PlateTotals({
  totals: t,
  count,
  valid,
  cloud,
  overPhoto,
  children,
}: {
  totals: ReturnType<typeof totals>;
  count: number;
  valid: boolean;
  cloud: boolean;
  overPhoto: boolean;
  children?: ReactNode;
}) {
  const textColor = overPhoto ? color.ink : color.paper;
  return (
    <View
      style={{
        gap: 5,
        backgroundColor: overPhoto ? "transparent" : color.green,
        padding: overPhoto ? 0 : 15,
        borderRadius: 19,
        borderBottomLeftRadius: 4,
      }}
    >
      {children}
      {valid && (
        <Text style={[s.text, { color: textColor }]}>
          {t.carbs.known === count ? display(t.carbs.value) : "—"} g carbs ·{" "}
          {t.fat.known === count ? display(t.fat.value) : "—"} g fat
        </Text>
      )}
      {valid && (
        <Text style={[s.note, { color: textColor }]}>
          {(["sodium", "fibre", "sugar", "saturatedFat"] as const)
            .map((k) =>
              t[k].known
                ? nutrients[k].label +
                  " " +
                  amount(k, t[k].value) +
                  " " +
                  nutrients[k].unit +
                  (t[k].known !== count ? " (partial)" : "")
                : "",
            )
            .filter(Boolean)
            .join(" · ")}
        </Text>
      )}
      <Text style={[s.note, { color: textColor }]}>
        {!valid || t.energy.known !== count || t.protein.known !== count
          ? "Partial totals · check missing values"
          : cloud
            ? "Estimated serving"
            : "Typical portions · not measured from the photo"}
      </Text>
    </View>
  );
}
