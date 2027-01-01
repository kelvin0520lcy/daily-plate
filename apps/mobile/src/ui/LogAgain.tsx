import { Pressable, Text } from "react-native";
import { brand, color, font } from "./theme";

/** Opens an earlier meal for a check before it is saved again. */
export function LogAgain({
  name,
  bright = false,
  quiet = false,
  onPress,
}: {
  name: string;
  /** Filled, for the one main choice on a page. */
  bright?: boolean;
  quiet?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Log again, " + name}
      accessibilityHint="Opens it for a check before saving."
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 8,
        borderRadius: 10,
        borderWidth: quiet ? 1.5 : 2,
        borderColor: quiet ? color.edge : brand.yolk,
        backgroundColor: bright ? brand.yolk : color.paper,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        maxFontSizeMultiplier={1.5}
        style={{
          fontFamily: font.bold,
          fontSize: bright ? 16 : 14,
          textAlign: "center",
          color: bright ? brand.ink : color.ink,
        }}
      >
        Log again
      </Text>
    </Pressable>
  );
}
