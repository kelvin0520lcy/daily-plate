import { Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import {
  amount,
  currencies,
  type Goals,
  money,
  remaining,
  spending,
  type totals,
} from "@diary/core";
import { color, font } from "../../ui/theme";
import type { Meal } from "./model";

type Line = { name: string; value?: string; unit?: string; strong?: boolean };

/** What the day cost against each daily limit. Unknown prices stay visible. */
export function costs(meals: Pick<Meal, "purchase">[], goals: Goals) {
  const cash = spending(meals.map((m) => m.purchase));
  const unpriced = meals.length > 0 && cash.missing === meals.length;
  const lines = currencies.flatMap((c): Line[] => {
    const limit = goals.limits[c];
    if (limit === undefined && !cash[c]) return [];
    const guessed = cash.estimated[c];
    const left = remaining(cash, c, limit);
    return [
      // Two currencies are never added together.
      ...(unpriced || (guessed && guessed === cash[c])
        ? []
        : [{ name: "Paid", value: money(cash[c] - guessed, c), strong: true }]),
      ...(guessed ? [{ name: "Estimated", value: money(guessed, c) }] : []),
      ...(limit === undefined
        ? []
        : [{ name: "Budget", value: money(limit, c) }]),
      ...(left !== null && left < 0
        ? [
            guessed
              ? // Nobody has spent an estimate yet, so this can't be exact.
                { name: "About " + money(-left, c) + " over" }
              : { name: "Over by", value: money(-left, c), strong: true },
          ]
        : []),
    ];
  });
  const notes = [
    cash.missing === 1 && "1 price missing",
    cash.missing > 1 && cash.missing + " prices missing",
    cash.prepaid === 1 && "1 meal prepaid",
    cash.prepaid > 1 && cash.prepaid + " meals prepaid",
  ].filter((note) => note !== false);
  return { lines, notes };
}

function Entry({ name, value, unit, strong }: Line) {
  const { width, fontScale } = useWindowDimensions();
  const small = width < 350;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 5,
      }}
    >
      <Text
        maxFontSizeMultiplier={1.12}
        style={{
          flexShrink: value ? 0 : 1,
          fontFamily: value ? font.text : font.bold,
          fontSize: small ? 12 : 13,
          color: value ? color.muted : color.ink,
        }}
      >
        {/* The meals below say "Est." too. */}
        {name === "Estimated" && width < 350 * fontScale ? "Est." : name}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.12}
        style={{
          flexShrink: 1,
          fontFamily: font.heavy,
          fontSize: (strong ? 17 : 14) - (small ? 1 : 0),
          lineHeight: strong ? 21 : 18,
          color: color.ink,
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
        {!!unit && (
          <Text style={{ fontFamily: font.text, fontSize: 13 }}> {unit}</Text>
        )}
      </Text>
    </View>
  );
}

/** The day's bill, tucked under the plate: calories first, then money. */
export function Receipt({
  energy: { value, known, count },
  meals,
  goals,
}: {
  energy: ReturnType<typeof totals>["energy"];
  meals: Meal[];
  goals: Goals;
}) {
  const target = goals.targets.energy;
  const { lines, notes } = costs(meals, goals);
  const food: Line[] = [
    count && value === null
      ? { name: "Eaten", value: "No data" }
      : {
          name: known < count ? "At least" : "Eaten",
          value: amount("energy", value ?? 0),
          unit: "kcal",
          strong: true,
        },
    target
      ? { name: "Goal", value: amount("energy", target), unit: "kcal" }
      : { name: "Goal", value: "Not set" },
  ];
  return (
    <View
      accessible
      accessibilityLabel={[...food, ...lines]
        .map(({ name, value, unit }) =>
          [name, value, unit].filter(Boolean).join(" "),
        )
        .concat(notes)
        .join(", ")}
      style={{ flex: 1, maxWidth: 210 }}
    >
      <View
        style={{
          paddingTop: 13,
          paddingBottom: 6,
          paddingLeft: 24,
          paddingRight: 10,
          gap: 5,
          backgroundColor: color.slip,
        }}
      >
        {food.map((line) => (
          <Entry key={line.name} {...line} />
        ))}
        {lines.length + notes.length > 0 && (
          <Svg
            width="100%"
            height={7}
            viewBox="0 0 126 7"
            preserveAspectRatio="none"
            accessible={false}
          >
            <Path
              d="M0 4H126"
              stroke={color.edge}
              strokeWidth={1.2}
              strokeDasharray={[4, 3]}
            />
          </Svg>
        )}
        {lines.map((line, i) => (
          <Entry key={line.name + i} {...line} />
        ))}
        {notes.map((note) => (
          <Text
            key={note}
            maxFontSizeMultiplier={1.12}
            style={{
              fontFamily: font.text,
              fontSize: 12,
              lineHeight: 16,
              color: color.muted,
            }}
          >
            {note}
          </Text>
        ))}
      </View>
      <Svg
        width="100%"
        height={9}
        viewBox="0 0 160 9"
        preserveAspectRatio="none"
        accessible={false}
        // Overlaps by a point, so that rounding never leaves a gap between them.
        style={{ marginTop: -1 }}
      >
        <Path d={torn} fill={color.slip} />
      </Svg>
    </View>
  );
}
/** The lower edge, as if torn from a roll. */
const torn =
  "M0 0H160V8" +
  Array.from(
    { length: 20 },
    (_, i) => "L" + (160 - (i + 1) * 8) + " " + (i % 2 ? 8 : 3),
  ).join("") +
  "Z";
