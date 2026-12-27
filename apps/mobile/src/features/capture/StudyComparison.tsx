import { display, scale, type Food } from "@diary/core";
import { Text, View } from "react-native";
import { Action, styles as s } from "../../ui/controls";

export function StudyComparison({
  study,
  target,
  apply,
}: {
  study: Food;
  target?: number;
  apply: (amount: number) => void;
}) {
  const values = target ? scale({ ...study, amount: target }).scaled : null;
  return (
    <View style={s.card}>
      <Text style={s.kicker}>Singapore sample · {study.basis} g</Text>
      <Text style={s.heading}>{study.name}</Text>
      {values && (
        <Text style={s.number}>
          {target} g · {display(values.energy ?? null)} kcal ·{" "}
          {display(values.protein ?? null)} g protein ·{" "}
          {display(values.sodium ?? null)} mg sodium
        </Text>
      )}
      <Text style={s.note}>
        Scaled to your portion. This replaces the ingredients with one published
        recipe. Recipes vary. Fibre, sugar and saturated fat are unavailable.
      </Text>
      <Action
        title="Use study estimate"
        kind="light"
        disabled={!target}
        onPress={() => target && apply(target)}
      />
    </View>
  );
}
