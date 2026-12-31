import { Text, View } from "react-native";
import { amount, percentOf, type totals } from "@diary/core";
import { styles as s } from "../../ui/controls";
import { Plate } from "../../ui/Plate";
import { color, font } from "../../ui/theme";

type Energy = ReturnType<typeof totals>["energy"];

/** What to say about calories. An incomplete total never claims what is left. */
function energyText(
  { value, known, count }: Energy,
  target: number | undefined,
) {
  if (!count)
    return target
      ? { number: amount("energy", target), unit: "kcal left" }
      : { number: "0", unit: "kcal eaten" };
  if (value === null)
    return { number: "No data", unit: "", note: "Add it from the food label" };
  if (known < count) {
    // What is known can already be more than the goal.
    const over = !!target && value > target;
    return {
      before: "At least",
      number: amount("energy", over ? value - target : value),
      unit: over ? "kcal over" : "kcal eaten",
      note: known + " of " + count + " foods known",
    };
  }
  if (!target) return { number: amount("energy", value), unit: "kcal eaten" };
  const left = target - value;
  return {
    number: amount("energy", Math.abs(left)),
    unit: left < 0 ? "kcal over" : "kcal left",
  };
}

/** The day's calories against the goal. The rim never fills from a guess. */
export function EnergyPlate({
  energy,
  target,
  day,
  size,
}: {
  energy: Energy;
  target?: number;
  /** What the day is called, such as "Today". */
  day: string;
  size: number;
}) {
  const complete =
    energy.count > 0 && energy.known === energy.count && energy.value !== null;
  const share = complete && target ? energy.value! / target : undefined;
  const { before, number, unit, note } = energyText(energy, target);
  return (
    <Plate share={share} size={size}>
      <View
        accessible
        accessibilityRole={share === undefined ? undefined : "progressbar"}
        accessibilityLabel={
          (share === undefined
            ? day
            : "Energy, " +
              percentOf(energy.value!, target!) +
              "% of goal, " +
              day) +
          ": " +
          [before, number, unit].filter(Boolean).join(" ") +
          (share === undefined ? "" : " of " + amount("energy", target!)) +
          (note ? ", " + note : "")
        }
        style={{ width: "100%", alignItems: "center" }}
      >
        {!!before && (
          <Text
            maxFontSizeMultiplier={1.15}
            style={[small, { fontFamily: font.text, color: color.ink }]}
          >
            {before}
          </Text>
        )}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.12}
          style={{
            color: color.ink,
            fontFamily: font.heavy,
            fontSize: (unit ? 42 : 28) * (size / 188),
            lineHeight: (unit ? 47 : 34) * (size / 188),
            letterSpacing: -1.4,
            fontVariant: ["tabular-nums"],
          }}
        >
          {number}
        </Text>
        {!!unit && (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.2}
            style={{ color: color.ink, fontFamily: font.bold, fontSize: 15 }}
          >
            {unit}
          </Text>
        )}
        {!!note && (
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={1.15}
            style={[s.note, small, { textAlign: "center" }]}
          >
            {note}
          </Text>
        )}
      </View>
    </Plate>
  );
}
const small = { fontSize: 13, lineHeight: 17 };
