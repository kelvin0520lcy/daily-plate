import { Image, View } from "react-native";
import { Icon } from "./art";
import { color } from "./theme";

export function MealPhoto({
  photo,
  size = 76,
  placeholder = false,
}: {
  photo?: string;
  size?: number;
  /** Fills the space when there is no photo, so lists stay aligned. */
  placeholder?: boolean;
}) {
  const shape = { height: size, width: size, borderRadius: size * 0.32 };
  if (photo)
    return (
      <Image
        accessibilityLabel="Saved meal photo"
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={shape}
      />
    );
  if (!placeholder) return null;
  return (
    <View
      style={[
        shape,
        {
          backgroundColor: color.soft,
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Icon name="Saved" tint={color.muted} size={size * 0.4} />
    </View>
  );
}
