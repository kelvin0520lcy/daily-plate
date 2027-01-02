import { Text, View } from "react-native";
import { display, readDecimal } from "@diary/core";
import { styles as s } from "../../ui/controls";
import { Segments } from "../../ui/Segments";
import { type Draft } from "./draft";
import { type Remembered, riceIn } from "./memory";

const heading = [s.heading, { fontSize: 17, lineHeight: 23 }];
const weigh = (inputs: Draft["inputs"]) =>
  display(inputs.reduce((sum, { amount }) => sum + readDecimal(amount), 0));

/** Two quick questions in place of a photo or a scale. */
export function MemoryPortion({
  served,
  before,
  value,
  change,
}: {
  /** The foods of a normal portion. */
  served: Draft["inputs"];
  /** That portion was logged before. */
  before: boolean;
  value: Remembered;
  change: (value: Remembered) => void;
}) {
  const rice = served[riceIn(served)];
  return (
    <>
      <View style={{ gap: 8 }}>
        <Text style={heading}>How big was it?</Text>
        <Segments
          name="Portion"
          choices={[
            ["small", "Small"],
            ["normal", "Normal"],
            ["large", "Large"],
          ]}
          value={value.size}
          change={(size) => change({ ...value, size })}
        />
        <Text style={s.note}>
          {before
            ? "Normal is what you logged last time, "
            : "Normal is a typical serving, "}
          {weigh(served)} g.
        </Text>
      </View>
      {rice && (
        <View style={{ gap: 8 }}>
          <Text style={heading}>How much of the rice did you eat?</Text>
          <Segments
            name="Rice"
            choices={[
              ["none", "None"],
              ["half", "Half"],
              ["all", "All"],
              ["extra", "Extra"],
            ]}
            value={value.rice}
            change={(share) => change({ ...value, rice: share })}
          />
        </View>
      )}
    </>
  );
}
