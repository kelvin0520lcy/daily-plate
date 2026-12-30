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
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        paddingTop: 10,
        paddingBottom: 20,
      }}
    >
      <View
        style={{
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
          paddingHorizontal: 20,
        }}
      >
        {children}
      </View>
    </View>
  );
}

export const onHeader = {
  title: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: 30,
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
        backgroundColor: brand.veil,
        opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
      })}
    >
      {icon ? <Icon name={icon} tint={brand.white} size={22} /> : children}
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
        borderRadius: 26,
        paddingHorizontal: 20,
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

export function Masthead({
  initial,
  openSettings,
}: {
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
        gap: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          flexShrink: 1,
        }}
      >
        <Logo />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[onHeader.title, { fontSize: 21, flexShrink: 1 }]}
        >
          Daily Plate
        </Text>
      </View>
      <RoundButton label="Settings" onPress={openSettings}>
        {initial ? (
          <Text
            style={{ fontFamily: font.bold, fontSize: 17, color: brand.white }}
          >
            {initial}
          </Text>
        ) : (
          <Icon name="Profile" tint={brand.white} size={22} />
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
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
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
