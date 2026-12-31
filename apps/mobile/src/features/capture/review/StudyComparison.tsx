import {
  amount as shown,
  display,
  scale,
  totals,
  type Food,
  readable,
} from "@diary/core";
import { Text, View } from "react-native";
import { Action, styles as s } from "../../../ui/controls";

export function StudyComparison({
  study,
  current,
  target,
  apply,
}: {
  study: Food;
  current: Food[];
  target?: number;
  apply: (amount: number) => void;
}) {
  const values = target ? scale({ ...study, amount: target }).scaled : null;
  const grams = current.reduce((sum, f) => sum + f.amount, 0);
  const actual =
    target && grams > 0
      ? totals(
          current
            .filter((f) => Object.keys(f.values).length)
            .map((f) => scale({ ...f, amount: (f.amount * target) / grams })),
        )
      : undefined;
  return (
    <View style={s.card}>
      <Text style={s.kicker}>Compare at the same weight</Text>
      {actual && (
        <>
          <Text style={s.label}>Current ingredients</Text>
          <Text style={s.text}>
            {target} g has {shown("energy", actual.energy.value)} kcal,{" "}
            {display(actual.protein.value)} g protein and{" "}
            {shown("sodium", actual.sodium.value)} mg sodium
          </Text>
          {[actual.energy, actual.protein, actual.sodium].some(
            (v) => v.known < current.length,
          ) && <Text style={s.note}>Partial ingredient totals</Text>}
        </>
      )}
      <Text style={s.label}>Singapore sample of {study.basis} g</Text>
      <Text style={s.label}>{readable(study.name)}</Text>
      {values && (
        <Text style={s.number}>
          {target} g has {shown("energy", values.energy ?? null)} kcal,{" "}
          {display(values.protein ?? null)} g protein and{" "}
          {shown("sodium", values.sodium ?? null)} mg sodium
        </Text>
      )}
      <Text style={s.note}>
        Confirm to keep the ingredients, or switch to this whole dish. Switching
        replaces the ingredients and omits fibre, sugar and saturated fat. The
        study tested one sample from one food court, and other sources often
        list more sodium.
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
