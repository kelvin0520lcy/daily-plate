import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { color, styles as s } from "../../../ui/controls";
import { fraction } from "../estimation/measurement";

function Dish({ amount }: { amount: number }) {
  return (
    <Svg width={29} height={29} viewBox="0 0 32 32" accessible={false}>
      <Circle
        cx={16}
        cy={16}
        r={15}
        fill={color.paper}
        stroke={color.edge}
        strokeWidth={1.5}
      />
      {amount === 1 ? (
        <Circle cx={16} cy={16} r={11} fill={color.orange} />
      ) : (
        <Path
          d={
            amount === 0.5
              ? "M16 5 A11 11 0 0 1 16 27 L16 5"
              : "M16 5 A11 11 0 1 1 5 16 L16 16 Z"
          }
          fill={color.orange}
        />
      )}
    </Svg>
  );
}
export function ServingPicker({
  pair = false,
  base,
  current,
  choose,
}: {
  pair?: boolean;
  base: number[];
  current: number[];
  choose: (weights: number[]) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  // Two rows of two, so that no choice is left alone on a second row.
  const paired = pair || width < 350 * fontScale;
  const single = base.length === 1 && !pair;
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.kicker}>How much did you eat?</Text>
      <View style={[s.row, { gap: 5, alignItems: "stretch" }]}>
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
                backgroundColor: selected ? color.green : color.soft,
                borderRadius: 24,
                flexGrow: 1,
                flexBasis: paired ? "46%" : 68,
                minHeight: 48,
                paddingVertical: 10,
                gap: 5,
                alignItems: "center",
                justifyContent: "center",
                opacity: !weights || pressed ? 0.55 : 1,
              })}
            >
              {!pair && (
                <View style={{ flexDirection: "row" }}>
                  <Dish amount={Math.min(n, 1)} />
                  {n > 1 && <Dish amount={n - 1} />}
                </View>
              )}
              <Text
                style={[
                  s.label,
                  {
                    textAlign: "center",
                    color: selected ? color.paper : color.ink,
                  },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
