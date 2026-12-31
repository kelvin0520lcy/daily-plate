import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { color, styles as s } from "../../../ui/controls";
import { brand, font } from "../../../ui/theme";
import { fraction } from "../estimation/measurement";

/** A plate with as much of its yolk as was eaten. */
function Dish({ amount, on }: { amount: number; on: boolean }) {
  return (
    <Svg width={44} height={44} viewBox="0 0 44 44" accessible={false}>
      <Circle
        cx={22}
        cy={22}
        r={20.5}
        fill={color.plate}
        stroke={on ? color.green : color.edge}
        strokeWidth={on ? 3 : 1.2}
      />
      <Circle cx={22} cy={22} r={14} fill={color.rim} />
      {amount === 1 ? (
        <Circle cx={22} cy={22} r={12.5} fill={brand.yolk} />
      ) : (
        <Path
          d={
            amount === 0.5
              ? "M22 9.5a12.5 12.5 0 0 1 0 25z"
              : "M22 9.5a12.5 12.5 0 1 1-12.5 12.5H22z"
          }
          fill={brand.yolk}
        />
      )}
    </Svg>
  );
}

export function ServingPicker({
  title = "How much did you eat?",
  whole = "All of it",
  pair = false,
  base,
  current,
  choose,
}: {
  title?: string;
  /** Under the full plate. */
  whole?: string;
  pair?: boolean;
  base: number[];
  current: number[];
  choose: (weights: number[]) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  // Two rows of two, so that no choice is left alone on a second row.
  const paired = pair || width < 250 * fontScale;
  const single = base.length === 1 && !pair;
  return (
    <View style={{ gap: 6 }}>
      <Text style={[s.heading, { fontSize: 17, lineHeight: 23 }]}>{title}</Text>
      <View style={[s.row, { gap: 4, alignItems: "stretch" }]}>
        {[0.5, 0.75, 1, single ? 2 : 1.5].map((n, i) => {
          const label = (
            pair
              ? ["1 sandwich", "1½ sandwiches", "2 sandwiches", "3 sandwiches"]
              : single
                ? ["½ serving", "¾ serving", "One serving", "2 servings"]
                : ["Half plate", "¾ plate", "Full plate", "1½ plates"]
          )[i]!;
          const weights = fraction(base, n);
          const selected =
            !!weights && weights.every((w, j) => w === current[j]);
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected, disabled: !weights }}
              disabled={!weights}
              onPress={() => weights && choose(weights)}
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: paired ? "46%" : 60,
                minHeight: 48,
                paddingVertical: 6,
                gap: 4,
                alignItems: "center",
                justifyContent: "center",
                opacity: !weights || pressed ? 0.55 : 1,
              })}
            >
              {!pair && (
                <View style={{ flexDirection: "row" }}>
                  <Dish amount={Math.min(n, 1)} on={selected} />
                  {n > 1 && (
                    <View style={{ marginLeft: -18 }}>
                      <Dish amount={n - 1} on={selected} />
                    </View>
                  )}
                </View>
              )}
              <View
                style={{
                  borderBottomWidth: 3,
                  borderColor: selected ? brand.yolk : "transparent",
                }}
              >
                <Text
                  style={{
                    textAlign: "center",
                    fontFamily: selected ? font.bold : font.text,
                    fontSize: 14,
                    lineHeight: 20,
                    color: color.ink,
                  }}
                >
                  {pair
                    ? label
                    : ["Half", "¾", whole, single ? "Double" : "1½"][i]}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
