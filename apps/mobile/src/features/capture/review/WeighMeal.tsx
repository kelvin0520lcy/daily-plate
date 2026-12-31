import { Text, View } from "react-native";
import { PinnedAction } from "../../../ui/ActionBar";
import { BringIntoView } from "../../../ui/BringIntoView";
import { Action, Field, styles as s } from "../../../ui/controls";

export function WeighMeal({
  weight,
  current,
  asked,
  valid,
  change,
  apply,
  cancel,
}: {
  weight: string;
  /** Grams on the plate now, as an example. */
  current: number;
  /** Set when the button bar asked for the weight. */
  asked: number;
  valid: boolean;
  change: (text: string) => void;
  apply: () => void;
  cancel: () => void;
}) {
  return (
    <BringIntoView when>
      <Text style={s.note}>
        Exclude the container and leftovers. This scales all ingredients in
        their current proportions. Their ratios remain estimates.
      </Text>
      <View style={s.row}>
        <Field
          title="Net weight (g)"
          numeric
          value={weight}
          placeholder={String(Math.round(current))}
          change={change}
          asked={asked}
        />
      </View>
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
    </BringIntoView>
  );
}
