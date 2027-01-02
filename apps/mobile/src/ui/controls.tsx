import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { brand, color, font, themed } from "./theme";

export { color };
export const styles = themed((c) =>
  StyleSheet.create({
    kicker: { fontFamily: font.semi, color: c.muted, fontSize: 15 },
    rule: {
      borderBottomWidth: 1,
      borderBottomColor: c.line,
      paddingVertical: 12,
      gap: 5,
    },
    number: {
      fontFamily: font.bold,
      fontVariant: ["tabular-nums"],
      fontSize: 17,
      color: c.ink,
    },
    page: { flex: 1, backgroundColor: c.paper },
    body: {
      paddingHorizontal: 16,
      paddingVertical: 18,
      gap: 18,
      width: "100%",
      maxWidth: 640,
      alignSelf: "center",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flexWrap: "wrap",
    },
    title: {
      fontSize: 26,
      lineHeight: 32,
      fontFamily: font.display,
      letterSpacing: -0.4,
      color: c.ink,
    },
    heading: {
      fontSize: 19,
      lineHeight: 25,
      fontFamily: font.display,
      color: c.ink,
    },
    text: { fontFamily: font.text, fontSize: 16, lineHeight: 23, color: c.ink },
    note: {
      fontFamily: font.text,
      fontSize: 14,
      lineHeight: 20,
      color: c.muted,
    },
    label: { fontFamily: font.semi, fontSize: 15, color: c.ink },
    big: {
      fontFamily: font.heavy,
      fontSize: 40,
      lineHeight: 46,
      letterSpacing: -1,
      color: c.ink,
    },
    card: {
      backgroundColor: c.soft,
      borderRadius: 14,
      padding: 16,
      gap: 14,
    },
    button: {
      backgroundColor: brand.yolk,
      minHeight: 52,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    field: {
      backgroundColor: c.paper,
      borderRadius: 10,
      borderColor: c.edge,
      borderWidth: 1,
      minHeight: 52,
      paddingHorizontal: 14,
      fontFamily: font.text,
      fontSize: 17,
      color: c.ink,
    },
  }),
);

export function Action({
  title,
  onPress,
  kind = "primary",
  label = title,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "light" | "danger";
  label?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === "light" && {
          backgroundColor: "transparent",
          borderWidth: 1.5,
          borderColor: color.edge,
        },
        kind === "danger" && { backgroundColor: color.red },
        disabled && { opacity: 0.5 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
      ]}
    >
      <Text
        style={{
          fontFamily: font.bold,
          fontSize: 16,
          textAlign: "center",
          color:
            kind === "primary"
              ? brand.ink
              : kind === "light"
                ? color.ink
                : color.paper,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({
  title,
  label = title,
  value,
  change,
  numeric = false,
  digits = false,
  placeholder,
  longest = 100,
  error,
  submit,
  asked = 0,
}: {
  /** Grows each time something else on the page asks to type here. */
  asked?: number;
  error?: string;
  title: string;
  label?: string;
  value: string;
  change: (text: string) => void;
  numeric?: boolean;
  /** Whole codes such as barcodes: digits only, at any length. */
  digits?: boolean;
  placeholder?: string;
  /** The most characters that fit, for words. */
  longest?: number;
  /** Runs for the tick on the keyboard. */
  submit?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (asked) input.current?.focus();
  }, [asked]);
  return (
    <View style={{ gap: 6, flexGrow: 1, flexBasis: 125 }}>
      <Text style={styles.label}>{title}</Text>
      <TextInput
        ref={input}
        style={[
          styles.field,
          !!error && { borderColor: color.red },
          // Android selects the old number at the first layout after focus.
          // One point less width makes that happen now, not after the first
          // digit has moved something else on the page.
          numeric && focused && { marginRight: 1 },
        ]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        value={value}
        onChangeText={change}
        onSubmitEditing={submit}
        returnKeyType={submit && "done"}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={color.muted}
        keyboardType={
          digits ? "number-pad" : numeric ? "decimal-pad" : "default"
        }
        maxLength={numeric ? 10 : longest}
        selectTextOnFocus={numeric}
        autoCorrect={false}
      />
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={[styles.note, { color: color.red }]}
        >
          {error}
        </Text>
      )}
    </View>
  );
}
