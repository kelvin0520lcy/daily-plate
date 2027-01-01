import { Text, View } from "react-native";
import { display, type Profile } from "@diary/core";
import { HeaderButton, onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";

/** The saved name and body details, at the top of Settings. */
export function ProfileFacts({
  name,
  profile,
  open,
}: {
  name?: string;
  profile?: Profile;
  open: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 16,
        marginTop: 14,
      }}
    >
      {!!name && (
        <Text
          style={{
            flexBasis: "100%",
            fontFamily: font.display,
            fontSize: 19,
            color: brand.white,
          }}
        >
          {name}
        </Text>
      )}
      {profile ? (
        (
          [
            ["Born", String(profile.birthYear)],
            ["Height", display(profile.heightCm) + " cm"],
            ["Weight", display(profile.weightKg) + " kg"],
          ] as const
        ).map(([fact, value]) => (
          <View key={fact} accessible style={{ flexGrow: 1 }}>
            <Text style={onHeader.note}>{fact}</Text>
            <Text
              style={{
                fontFamily: font.display,
                fontSize: 19,
                color: brand.white,
              }}
            >
              {value}
            </Text>
          </View>
        ))
      ) : (
        <Text style={[onHeader.note, { flexGrow: 1, flexBasis: 150 }]}>
          Add a few details to see what you need each day.
        </Text>
      )}
      <HeaderButton
        title={profile ? "Edit" : "Add details"}
        label="Profile"
        onPress={open}
      />
    </View>
  );
}
