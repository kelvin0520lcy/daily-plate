import { View } from "react-native";
import { Icon } from "./art";
import { brand } from "./theme";

/** The person, in yellow so that it stands out on the green header. */
export function Avatar({ size }: { size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: brand.yolk,
      }}
    >
      <Icon name="Profile" tint={brand.ink} size={Math.round(size * 0.58)} />
    </View>
  );
}
