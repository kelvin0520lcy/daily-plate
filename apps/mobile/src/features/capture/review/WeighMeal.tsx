import { Text } from "react-native";
import { PinnedAction } from "../../../ui/ActionBar";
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
      <Action
        title="Cancel"
        label="Cancel weighing"
        kind="light"
        onPress={cancel}
      />
      <PinnedAction
        title="Apply weight"
        summary="Apply the weight to go on"
        disabled={!valid}
        onPress={apply}
      />
    </>
  );
}
