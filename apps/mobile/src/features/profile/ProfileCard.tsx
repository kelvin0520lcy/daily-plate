import { Pressable, Text, View } from "react-native";
import { display, listed, type Profile } from "@diary/core";
import { Icon } from "../../ui/art";
import { Avatar } from "../../ui/Avatar";
import { onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";

/** The way to Profile, at the top of Settings. All of it can be tapped. */
export function ProfileCard({
  name,
  profile,
  open,
}: {
  name?: string;
  profile?: Profile;
  open: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Profile"
      accessibilityHint="Shows your name, details and estimated needs"
      onPress={open}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        marginTop: 14,
        padding: 14,
        borderRadius: 14,
        backgroundColor: brand.veil,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Avatar size={48} />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: font.display,
            fontSize: 19,
            color: brand.white,
          }}
        >
          {name ?? "My profile"}
        </Text>
        <Text style={onHeader.note}>
          {profile
            ? listed(
                "Born " + profile.birthYear,
                display(profile.heightCm) + " cm",
                display(profile.weightKg) + " kg",
              )
            : "Add a few details to see what you need each day."}
        </Text>
      </View>
      <Icon name="Next" tint={brand.white} size={20} />
    </Pressable>
  );
}
