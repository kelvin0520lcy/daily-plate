import { Image, View } from "react-native";
import { Plate } from "./art";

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
  if (photo)
    return (
      <Image
        accessibilityLabel="Saved meal photo"
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={{ height: size, width: size, borderRadius: 14 }}
      />
    );
  if (!placeholder) return null;
  return (
    <View
      style={{
        height: size,
        width: size,
        borderRadius: 14,
        backgroundColor: "#F4E9D3",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Plate size={size * 0.74} />
    </View>
  );
}
