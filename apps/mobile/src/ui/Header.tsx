import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { type IconName, Icon, Logo } from "./art";
import { brand, font } from "./theme";

/** The green top of every page. It scrolls away with the content. */
export function Header({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: brand.green,
        paddingTop: 8,
        paddingBottom: 18,
      }}
    >
      <View
        style={{
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
          paddingHorizontal: 16,
        }}
      >
        {children}
      </View>
    </View>
  );
}

export const onHeader = {
  title: {
    fontFamily: font.heavy,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    color: brand.white,
  },
  text: { fontFamily: font.text, fontSize: 16, color: brand.white },
  note: {
    fontFamily: font.text,
    fontSize: 14,
    lineHeight: 20,
    color: brand.soft,
  },
} as const;

export function RoundButton({
  icon,
  label,
  onPress,
  disabled = false,
  children,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? brand.veil : "transparent",
        opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
      })}
    >
      {icon ? <Icon name={icon} tint={brand.white} size={24} /> : children}
    </Pressable>
  );
}

/** A wide choice on green, such as New meal. */
export function HeaderButton({
  title,
  label = title,
  onPress,
  bright = false,
  disabled = false,
}: {
  title: string;
  label?: string;
  onPress: () => void;
  bright?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        borderRadius: 10,
        paddingHorizontal: 16,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bright ? brand.yolk : brand.veil,
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <Text
        style={{
          fontFamily: font.bold,
          fontSize: 15,
          textAlign: "center",
          color: bright ? brand.ink : brand.white,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** The logo, the day on show and the way to Settings. */
export function Masthead({
  title,
  note,
  greeting,
  initial,
  openSettings,
}: {
  title: string;
  note: string;
  /** Stands above the day when the day starts. */
  greeting?: string;
  /** First letter of the signed-in name. */
  initial?: string;
  openSettings: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        marginRight: -10,
      }}
    >
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={
          (greeting ? greeting + ". " : "") + title + ", " + note
        }
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          flex: 1,
        }}
      >
        <Logo size={29} />
        {greeting ? (
          <View style={{ flex: 1, paddingBottom: 4 }}>
            <Text
              // Wraps instead of being cut, so the name always shows.
              maxFontSizeMultiplier={1.1}
              style={[onHeader.title, { fontSize: 21, lineHeight: 26 }]}
            >
              {greeting}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={onHeader.note}>
              {title}, {note}
            </Text>
          </View>
        ) : (
          <>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.3}
              style={[onHeader.title, { flexShrink: 1 }]}
            >
              {title}
            </Text>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
              style={onHeader.note}
            >
              {note}
            </Text>
          </>
        )}
      </View>
      <RoundButton label="Settings" onPress={openSettings}>
        {initial ? (
          <Text
            style={{ fontFamily: font.bold, fontSize: 17, color: brand.white }}
          >
            {initial}
          </Text>
        ) : (
          <Icon name="Profile" tint={brand.white} size={24} />
        )}
      </RoundButton>
    </View>
  );
}

/** Pages opened from another page: a way back, then the title. */
export function PageHeader({
  title,
  back,
  disabled,
  leave,
  children,
}: {
  title: string;
  /** Says what the arrow does: "Back", or "Cancel" where work is dropped. */
  back: string;
  disabled?: boolean;
  leave: () => void;
  children?: ReactNode;
}) {
  return (
    <Header>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          marginLeft: -10,
        }}
      >
        <RoundButton
          icon={back === "Back" ? "Back" : "Close"}
          label={back}
          disabled={disabled}
          onPress={leave}
        />
        <Text accessibilityRole="header" style={[onHeader.title, { flex: 1 }]}>
          {title}
        </Text>
      </View>
      {children}
    </Header>
  );
}
