import { Text, View } from "react-native";
import { dayInSentence, localDay } from "@diary/core";
import { HeaderButton, onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";
import { type Pending, pendingName } from "./pending";

/** In the green top of Today, so it is seen before anything needs scrolling. */
export function DraftNotice({
  pending,
  resume,
  discard,
}: {
  pending: Pending;
  resume: () => void;
  discard: () => void;
}) {
  return (
    <View
      style={{
        backgroundColor: brand.veil,
        borderRadius: 24,
        padding: 14,
        gap: 12,
      }}
    >
      <View>
        <Text style={onHeader.note}>
          Unfinished meal for{" "}
          {dayInSentence(pending.draft.day, localDay(new Date()))}
        </Text>
        <Text
          numberOfLines={2}
          style={[onHeader.text, { fontFamily: font.bold, fontSize: 17 }]}
        >
          {pendingName(pending)}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <View style={{ flexGrow: 1 }}>
          <HeaderButton
            bright
            title="Resume"
            label="Resume draft"
            onPress={resume}
          />
        </View>
        <View style={{ flexGrow: 1 }}>
          <HeaderButton
            title="Discard"
            label="Discard draft"
            onPress={discard}
          />
        </View>
      </View>
      <Text style={onHeader.note}>Kept for a day. A new edit replaces it.</Text>
    </View>
  );
}
