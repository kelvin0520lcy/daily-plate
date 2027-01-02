import { Pressable, Text, View } from "react-native";
import { display, readDecimal } from "@diary/core";
import type { Piece } from "../catalogue/model";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import { Segments } from "../../ui/Segments";
import { font } from "../../ui/theme";
import { type Draft, inputFood } from "./draft";
import { type Remembered, riceIn } from "./memory";

const heading = [s.heading, { fontSize: 17, lineHeight: 23 }];
const weigh = (inputs: Draft["inputs"]) =>
  display(inputs.reduce((sum, { amount }) => sum + readDecimal(amount), 0));
const most = 50;
const inWords = (n: number) =>
  n === 0.5 ? "½" : n % 1 ? Math.floor(n) + "½" : String(n);

/** One tap for the usual numbers, and steps for any other. */
function Count({
  piece,
  value,
  change,
}: {
  piece: Piece;
  value?: number;
  change: (count: number) => void;
}) {
  const choices = piece.several
    ? [1, 2, 3, 4, 5, 6, 8, 10]
    : [0.5, 1, 1.5, 2, 3, 4];
  const name = (n: number) =>
    inWords(n) + " " + (n > 1 ? piece.units : piece.unit);
  const step = (label: string, icon: "Less" | "Add", by: number) => {
    const next = Math.min(most, Math.max(0.5, (value ?? 0) + by));
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => change(next)}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: color.quiet,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name={icon} tint={color.green} weight={2.2} />
      </Pressable>
    );
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={heading}>How many {piece.units} did you have?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {choices.map((n) => {
          const selected = n === value;
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={name(n)}
              accessibilityState={{ selected }}
              onPress={() => change(n)}
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: piece.several ? "22%" : "30%",
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
                backgroundColor: selected ? color.green : color.quiet,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text
                style={{
                  fontFamily: font.bold,
                  fontSize: 16,
                  color: selected ? color.paper : color.ink,
                }}
              >
                {inWords(n)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {step("One less", "Less", -1)}
        <Text
          accessibilityLiveRegion="polite"
          style={[s.number, { flexShrink: 1, textAlign: "center" }]}
        >
          {value === undefined ? "Not chosen yet" : name(value)}
        </Text>
        {step("One more", "Add", 1)}
      </View>
      <Text style={s.note}>
        One {piece.unit} is about {display(piece.grams)} g.
      </Text>
    </View>
  );
}

/** One or two quick questions in place of a photo or a scale. */
export function MemoryPortion({
  served,
  piece,
  value,
  change,
}: {
  /** The foods of a normal portion. */
  served: Draft["inputs"];
  /** Set for a food that is counted. */
  piece?: Piece;
  value: Remembered;
  change: (value: Remembered) => void;
}) {
  if (piece)
    return (
      <Count
        piece={piece}
        value={value.count}
        change={(count) => change({ ...value, count })}
      />
    );
  const rice = served[riceIn(served)];
  const only = served.length === 1 ? inputFood(served[0]!) : undefined;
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
          {value.before
            ? "Normal is your usual portion, " + weigh(served) + " g."
            : only?.source
              ? // USDA gives plain foods per 100 g, which nobody is served.
                "Normal is " +
                weigh(served) +
                " g. For other amounts, use Change foods or date."
              : "Normal is a typical serving, " + weigh(served) + " g."}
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
