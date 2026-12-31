import { Text, View } from "react-native";
import type { Food } from "@diary/core";
import { styles as s } from "../../ui/controls";
import { Segments } from "../../ui/Segments";
import { rawOrCooked, weighing } from "./weighing";

/** Which scale reading the numbers are for. Nothing shows if it can't matter. */
export function WeighedAs({
  food,
  swap,
}: {
  food: Food;
  /** The same food in the other state. The weight stays as it was read. */
  swap: (food: Food) => void;
}) {
  const pair = rawOrCooked(food);
  const note = weighing(food);
  if (!note) return null;
  // "raw" for meat and "dry" for rice or pasta.
  const uncooked =
    pair && (pair.state === "cooked" ? rawOrCooked(pair.other)! : pair).state;
  return (
    <View style={{ gap: 8 }}>
      {pair && (
        <Segments
          choices={[
            ["before", "Weighed " + uncooked],
            ["after", "Weighed cooked"],
          ]}
          value={pair.state === "cooked" ? "after" : "before"}
          change={(state) => {
            if ((state === "after") !== (pair.state === "cooked"))
              swap(pair.other);
          }}
        />
      )}
      <Text style={s.note}>{note}</Text>
    </View>
  );
}
