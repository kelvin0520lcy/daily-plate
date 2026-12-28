import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { color, styles as s } from "./controls";

export function Disclosure({
  title,
  children,
  initiallyOpen = false,
  required = false,
}: {
  title: string;
  children: ReactNode;
  initiallyOpen?: boolean;
  required?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const expanded = open || required;
  return (
    <View style={{ gap: expanded ? 12 : 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded, disabled: required }}
        disabled={required}
        onPress={() => setOpen(!open)}
        style={[
          s.row,
          {
            minHeight: 48,
            paddingHorizontal: 4,
            borderTopWidth: 1,
            borderColor: color.line,
          },
        ]}
      >
        <Text style={[s.label, { color: color.green, flex: 1 }]}>{title}</Text>
        {!required && (
          <Text style={{ color: color.green, fontSize: 23 }}>
            {expanded ? "−" : "+"}
          </Text>
        )}
      </Pressable>
      {expanded && children}
    </View>
  );
}
