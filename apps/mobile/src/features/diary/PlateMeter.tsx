import { Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  display,
  guide,
  percentOf,
  nutrients,
  type Goals,
  type totals,
} from "@diary/core";
import { Plate } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";

const tracks = [
  { key: "energy", radius: 67, ink: "#FFCB57" },
  { key: "protein", radius: 56, ink: "#87DFD7" },
] as const;

// One outer ring for energy and one inner ring for protein. A partial
// nutrient or missing target gets no ring and no remaining-amount claim.
export function PlateMeter({
  values,
  goals,
}: {
  values: ReturnType<typeof totals>;
  goals?: Goals;
}) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 370 || fontScale > 1.18;
  const size = narrow ? 96 : 138;
  const metrics = tracks.map((track) => {
    const { key } = track;
    const { known, count, value } = values[key],
      target = goals?.targets[key];
    const ratio =
      known === count && value !== null && target && target > 0
        ? value / target
        : undefined;
    const unit = nutrients[key].unit;
    const caption =
      known < count
        ? known + " of " + count + " known"
        : value === null
          ? target
            ? "Goal " + display(target) + " " + unit
            : ""
          : !target
            ? goals
              ? guide(key, value, true, goals.targets)
              : ""
            : "Goal " +
              display(target) +
              " " +
              unit +
              " · " +
              (key === "protein" && value >= target
                ? "goal met"
                : display(Math.abs(target - value)) +
                  " " +
                  unit +
                  (target >= value ? " left" : " over"));
    return { ...track, value, unit, caption, ratio };
  });
  return (
    <View
      style={{
        backgroundColor: color.green,
        borderRadius: 24,
        borderBottomLeftRadius: 5,
        flexDirection: "row",
        padding: 16,
        gap: 8,
        alignItems: "center",
        flexWrap: "wrap",
      }}
    >
      <View style={{ flexGrow: 1, flexBasis: 140, gap: 12 }}>
        {metrics.map(({ key, unit, value, caption, ink, ratio }) => (
          <View key={key}>
            <View style={[s.row, { gap: 6 }]}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: ink,
                }}
              />
              <Text style={[s.kicker, { color: ink }]}>
                {nutrients[key].label}
              </Text>
            </View>
            <Text
              style={{
                color: color.paper,
                fontFamily: "Condensed",
                fontSize: key === "energy" ? 39 : 32,
                fontVariant: ["tabular-nums"],
              }}
            >
              {display(value) + " " + unit}
            </Text>
            {!!caption && (
              <Text style={[s.note, { color: "#F1F5FF", lineHeight: 18 }]}>
                {caption}
              </Text>
            )}
            {ratio !== undefined && (
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={
                  nutrients[key].label +
                  " · " +
                  percentOf(ratio, 1) +
                  "% of goal"
                }
                accessibilityValue={{ text: percentOf(ratio, 1) + "%" }}
              />
            )}
          </View>
        ))}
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
          {metrics.map(
            ({ key, radius, ratio }) =>
              ratio !== undefined && (
                <Circle
                  key={key}
                  cx={72}
                  cy={72}
                  r={radius}
                  stroke="#4A6DB6"
                  strokeWidth={7}
                  fill="none"
                />
              ),
          )}
          {metrics.map(({ key, radius, ratio, ink }) => {
            if (!ratio) return null;
            const length = 2 * Math.PI * radius;
            return (
              <Circle
                key={key}
                cx={72}
                cy={72}
                r={radius}
                stroke={ink}
                strokeWidth={7}
                strokeLinecap="round"
                rotation={-90}
                origin="72,72"
                strokeDasharray={[length * Math.min(1, ratio), length]}
                fill="none"
              />
            );
          })}
        </Svg>
        <Plate
          size={
            size * (metrics.some((m) => m.ratio !== undefined) ? 0.74 : 1.03)
          }
        />
      </View>
    </View>
  );
}
