import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { styles as s } from "./controls";
import { FoodPicture } from "./FoodPicture";
import { StallSign } from "./StallSign";
import { color, font } from "./theme";

/** One meal: its picture, name and place, with its main number at the end. */
export function MealRow({
  label,
  name,
  photo,
  packaged,
  stall,
  detail,
  value,
  unit,
  extra,
  note,
  last = false,
  onPress,
}: {
  /** Read aloud for the button. */
  label: string;
  name: string;
  photo?: string;
  packaged?: boolean;
  stall?: string;
  /** Beside the stall, such as the price. */
  detail?: string;
  value: string;
  unit?: string;
  /** Under the number, such as the protein. */
  extra?: string;
  /** What is missing from this meal. */
  note?: string;
  last?: boolean;
  /** Without it the row only shows the meal. */
  onPress?: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  // Large letters get the whole width for the name, and the numbers below it.
  const stacked = width < 320 * fontScale;
  const number = (
    <Text
      style={{
        fontFamily: font.heavy,
        fontSize: 21,
        lineHeight: 25,
        color: color.ink,
        fontVariant: ["tabular-nums"],
      }}
    >
      {value}
      {!!unit && <Text style={[s.note, { fontSize: 12 }]}> {unit}</Text>}
    </Text>
  );
  const after = !!extra && (
    <Text style={[s.note, { fontSize: 12, lineHeight: 17 }]}>{extra}</Text>
  );
  const title = (
    <Text
      style={{
        flex: stacked ? undefined : 1,
        fontFamily: font.display,
        fontSize: 17,
        lineHeight: 21,
        color: color.ink,
      }}
    >
      {name}
    </Text>
  );
  return (
    <Pressable
      accessible
      accessibilityRole={onPress && "button"}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 82,
        paddingVertical: 10,
        borderBottomWidth: last ? 0 : 1,
        borderColor: color.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <FoodPicture photo={photo} name={name} packaged={packaged} size={62} />
      <View style={{ flex: 1, gap: 3 }}>
        {stacked ? (
          title
        ) : (
          <View
            style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}
          >
            {title}
            {number}
          </View>
        )}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            columnGap: 8,
            rowGap: 3,
          }}
        >
          {!!stall && <StallSign name={stall} />}
          {!!detail && (
            <Text style={[s.note, { fontSize: 13, lineHeight: 18 }]}>
              {detail}
            </Text>
          )}
          {!stacked && <View style={{ marginLeft: "auto" }}>{after}</View>}
        </View>
        {stacked && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "baseline",
              columnGap: 10,
            }}
          >
            {number}
            {after}
          </View>
        )}
        {!!note && (
          <Text style={[s.note, { fontSize: 13, lineHeight: 18 }]}>{note}</Text>
        )}
      </View>
    </Pressable>
  );
}
