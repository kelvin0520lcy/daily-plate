import { Text, View, Pressable } from "react-native";
import { styles as s, color } from "./controls";
import { Icon } from "./art";

export function MenuRow({
  label,
  note,
  onPress,
}: {
  label: string;
  note: string;
  onPress: () => void;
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
          paddingVertical: 14,
          opacity: pressed ? 0.6 : 1,
          borderTopWidth: 1,
          borderColor: color.line,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={s.number}>{label}</Text>
        <Text style={s.note}>{note}</Text>
      </View>
      <Icon name="Next" tint={color.muted} size={20} />
    </Pressable>
  );
}
