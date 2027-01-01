import { Text, View } from "react-native";
import { brand, color, font } from "./theme";

/** Where a meal came from, like the board over a stall. */
export function StallSign({
  name,
  onGreen = false,
}: {
  name: string;
  onGreen?: boolean;
}) {
  return (
    <View
      style={{
        flexShrink: 1,
        borderRadius: 3,
        paddingHorizontal: 7,
        paddingVertical: 1,
        backgroundColor: onGreen ? brand.white : color.green,
      }}
    >
      <Text
        numberOfLines={2}
        style={{
          fontFamily: font.bold,
          fontSize: 12,
          lineHeight: 17,
          color: onGreen ? brand.green : color.paper,
        }}
      >
        {name}
      </Text>
    </View>
  );
}
