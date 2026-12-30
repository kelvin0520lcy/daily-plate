import { Text, View, Pressable } from "react-native";
import { styles as s, color } from "./controls";
import { Icon } from "./art";

export function MenuRow({
  label,
  note,
  onPress,
  icon,
}: {
  label: string;
  note: string;
  onPress: () => void;
  icon: "Goals" | "Saved" | "Diary" | "Profile";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={note}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          padding: 13,
          backgroundColor: pressed ? "#F9E4B5" : "#FFFDF6",
          borderBottomWidth: 1,
          borderColor: color.line,
        },
      ]}
    >
      <View
        style={{ padding: 9, backgroundColor: "#F8ECCD", borderRadius: 14 }}
      >
        <Icon name={icon} tint={color.green} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.number}>{label}</Text>
        <Text style={s.note}>{note}</Text>
      </View>
      <Icon name="Next" tint={color.green} size={16} />
    </Pressable>
  );
}
