import { Text, View } from "react-native";
import { Action, Field, styles as s } from "../../../ui/controls";

export function WeighMeal({
  weight,
  valid,
  change,
  apply,
  cancel,
}: {
  weight: string;
  valid: boolean;
  change: (text: string) => void;
  apply: () => void;
  cancel: () => void;
}) {
  return (
    <>
      <Text style={s.note}>
        Exclude the container and leftovers. This scales all ingredients in
        their current proportions. Their ratios remain estimates.
      </Text>
      <Field title="Net weight (g)" numeric value={weight} change={change} />
      {!!weight && !valid && (
        <Text style={s.note}>
          Check each portion and use up to 10,000 g with at most two decimal
          places.
        </Text>
      )}
      <View style={s.row}>
        <Action title="Apply weight" disabled={!valid} onPress={apply} />
        <Action title="Cancel" kind="light" onPress={cancel} />
      </View>
    </>
  );
}
