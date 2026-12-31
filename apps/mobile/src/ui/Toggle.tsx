import { Pressable, Text, View } from "react-native";
import { color, styles as s } from "./controls";

export function Toggle({
  title,
  on,
  change,
}: {
  title: string;
  on: boolean;
  change: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: on }}
      onPress={change}
      style={{
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <Text style={[s.label, { flex: 1, fontSize: 16 }]}>{title}</Text>
      <View
        key={on ? "on" : "off"}
        style={{
          width: 52,
          height: 30,
          borderRadius: 15,
          padding: 3,
          alignItems: on ? "flex-end" : "flex-start",
          backgroundColor: on ? color.green : color.edge,
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: color.paper,
          }}
        />
      </View>
    </Pressable>
  );
}
