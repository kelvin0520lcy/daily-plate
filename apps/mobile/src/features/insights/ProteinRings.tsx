import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { display, shortDay, type week } from "@diary/core";
import { Icon } from "../../ui/art";
import { onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";

const size = 38;
const radius = 16;
const length = 2 * Math.PI * radius;

/** One small ring a day: how close protein came to its goal. */
export function ProteinRings({
  days,
  goal,
  today,
}: {
  days: ReturnType<typeof week>["days"];
  goal: (day: string) => number | undefined;
  today: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 14,
      }}
    >
      {days.map(({ day, meals, values }, i) => {
        const { value, known, count } = values.protein;
        const target = goal(day);
        const partial = meals.length > 0 && known < count;
        const ratio = target && value !== null && !partial ? value / target : 0;
        const met = ratio >= 1;
        // Without a goal a tick only says that something was logged.
        const done = met || (!target && meals.length > 0);
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={
              shortDay(day, today) +
              ", " +
              (!meals.length
                ? "nothing logged"
                : partial
                  ? "some protein values are missing"
                  : !target
                    ? "logged"
                    : met
                      ? "protein goal met"
                      : display(value) + " of " + target + " grams protein")
            }
            style={{
              alignItems: "center",
              gap: 3,
              opacity: day > today ? 0.45 : 1,
            }}
          >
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
                style={{ position: "absolute" }}
                accessible={false}
              >
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={4}
                  stroke={partial ? brand.protein : brand.veil}
                  strokeDasharray={partial ? [4, length / 12 - 4] : undefined}
                />
                {!partial && (done || ratio > 0) && (
                  <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={4}
                    strokeLinecap="round"
                    stroke={brand.protein}
                    rotation={-90}
                    origin={size / 2 + "," + size / 2}
                    strokeDasharray={[
                      length * Math.min(1, done ? 1 : ratio),
                      length,
                    ]}
                  />
                )}
              </Svg>
              {done ? (
                <Icon name="Check" tint={brand.white} size={17} weight={2.6} />
              ) : (
                <Text
                  allowFontScaling={false}
                  style={{
                    fontFamily: font.bold,
                    fontSize: 12,
                    color: ratio ? brand.white : brand.soft,
                  }}
                >
                  {ratio
                    ? Math.round(value!)
                    : partial || day > today
                      ? ""
                      : "–"}
                </Text>
              )}
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              style={[onHeader.note, { fontSize: 13 }]}
            >
              {["M", "T", "W", "T", "F", "S", "S"][i]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
