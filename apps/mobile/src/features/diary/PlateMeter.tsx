import { Animated, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  amount,
  nutrients,
  percentOf,
  type Goals,
  type totals,
} from "@diary/core";
import { Plate } from "../../ui/art";
import { Macros } from "../../ui/Macros";
import { useReveal } from "../../ui/useReveal";
import { color, styles as s } from "../../ui/controls";

const Arc = Animated.createAnimatedComponent(Circle);
const radius = 65;
const length = 2 * Math.PI * radius;

function Ring({ ratio }: { ratio: number }) {
  const progress = useReveal(Math.min(1, ratio));
  return (
    <Arc
      cx={72}
      cy={72}
      r={radius}
      stroke={ratio > 1 ? "#FF8A6B" : "#FFCB57"}
      strokeWidth={11}
      strokeLinecap="round"
      rotation={-90}
      origin="72,72"
      strokeDasharray={[length, length]}
      strokeDashoffset={progress.interpolate({
        inputRange: [0, 1],
        outputRange: [length, 0],
      })}
      fill="none"
    />
  );
}

type Total = ReturnType<typeof totals>["energy"];

/** What to say about calories. An incomplete total never claims what is left. */
function energyText({ value, known, count }: Total, target?: number) {
  const eaten = amount("energy", value) + " kcal";
  if (!count)
    return target
      ? {
          title: amount("energy", target) + " kcal left",
          note: "Nothing logged yet",
        }
      : { title: "Nothing logged yet", note: "" };
  if (value === null)
    return { title: "No calorie data", note: "Add it from the food label" };
  if (known < count)
    return {
      title: "At least " + eaten,
      note: "Calories known for " + known + " of " + count + " foods",
    };
  if (!target) return { title: eaten, note: "" };
  const left = target - value;
  return {
    title:
      left === 0
        ? "Goal reached"
        : amount("energy", Math.abs(left)) +
          (left > 0 ? " kcal left" : " kcal over"),
    note: eaten + " of " + amount("energy", target) + " eaten",
  };
}

// The ring shows energy against its goal. A partial total or a missing goal
// gets no ring and no remaining-amount claim.
export function PlateMeter({
  values,
  goals,
}: {
  values: ReturnType<typeof totals>;
  goals?: Goals;
}) {
  const { width, fontScale } = useWindowDimensions();
  const size = width < 370 || fontScale > 1.18 ? 92 : 126;
  const ratioOf = (key: "energy" | "protein") => {
    const { known, count, value } = values[key];
    const target = goals?.targets[key];
    return known === count && value !== null && target && target > 0
      ? value / target
      : undefined;
  };
  const ratio = ratioOf("energy");
  const { title, note } = energyText(values.energy, goals?.targets.energy);
  return (
    <View
      style={{
        backgroundColor: color.green,
        borderRadius: 24,
        borderBottomLeftRadius: 5,
        padding: 18,
        gap: 18,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[s.kicker, { color: "#FFCB57" }]}>Energy</Text>
          <Text
            style={{
              color: color.paper,
              fontFamily: "Condensed",
              fontSize: 36,
              lineHeight: 41,
              fontVariant: ["tabular-nums"],
            }}
          >
            {title}
          </Text>
          {!!note && <Text style={[s.note, { color: "#F1F5FF" }]}>{note}</Text>}
        </View>
        <View
          style={{
            width: size,
            height: size,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg
            width={size}
            height={size}
            viewBox="0 0 144 144"
            style={{ position: "absolute" }}
            accessible={false}
          >
            {ratio !== undefined && (
              <Circle
                cx={72}
                cy={72}
                r={radius}
                stroke="#4A6DB6"
                strokeWidth={11}
                fill="none"
              />
            )}
            {!!ratio && <Ring ratio={ratio} />}
          </Svg>
          <Plate size={size * (ratio === undefined ? 1.03 : 0.76)} />
        </View>
      </View>
      {values.energy.count > 0 && <Macros values={values} goals={goals} />}
      {(["energy", "protein"] as const).map((key) => {
        const progress = ratioOf(key);
        if (progress === undefined) return null;
        const percent = percentOf(progress, 1);
        return (
          <View
            key={key}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={
              nutrients[key].label + ", " + percent + "% of goal"
            }
            accessibilityValue={{ text: percent + "%" }}
            style={{ position: "absolute" }}
          />
        );
      })}
    </View>
  );
}
