import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon } from "./art";
import { color, styles as s } from "./controls";

export function Disclosure({
  title,
  value,
  children,
  initiallyOpen = false,
  asked = 0,
  required = false,
}: {
  title: string;
  /** What is set inside, shown while it is closed too. */
  value?: string;
  children: ReactNode;
  initiallyOpen?: boolean;
  /** Grows each time something else on the page asks to open it. */
  asked?: number;
  required?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [answered, setAnswered] = useState(asked);
  if (asked !== answered) {
    setAnswered(asked);
    if (asked) setOpen(true);
  }
  const expanded = open || required;
  return (
    <View style={{ gap: expanded ? 12 : 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityValue={value ? { text: value } : undefined}
        accessibilityState={{ expanded, disabled: required }}
        disabled={required}
        onPress={() => setOpen(!open)}
        style={[
          s.row,
          {
            minHeight: 52,
            flexWrap: "nowrap",
            borderTopWidth: 1,
            borderColor: color.line,
          },
        ]}
      >
        <Text style={[s.label, { color: color.green, flex: 1 }]}>{title}</Text>
        {!!value && (
          <Text style={[s.label, { flexShrink: 1, textAlign: "right" }]}>
            {value}
          </Text>
        )}
        {!required && (
          <Icon name={expanded ? "Less" : "Add"} tint={color.green} size={20} />
        )}
      </Pressable>
      {expanded && children}
    </View>
  );
}
