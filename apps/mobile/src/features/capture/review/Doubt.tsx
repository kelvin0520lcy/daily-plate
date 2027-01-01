import { Pressable, Text, View } from "react-native";
import { display, inSentence } from "@diary/core";
import { Handwritten } from "../../../ui/Handwritten";
import { color, font } from "../../../ui/theme";

function Answer({
  title,
  label,
  on,
  onPress,
}: {
  title: string;
  label: string;
  on?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: 1,
        minHeight: 48,
        paddingHorizontal: 10,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: color.noteEdge,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: on ? color.noteEdge : "transparent",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text
        style={{
          fontFamily: font.bold,
          fontSize: 14,
          textAlign: "center",
          color: on ? color.note : color.noteInk,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** A yellow note about one food that was hard to see. It never blocks saving. */
export function Doubt({
  name,
  grams,
  left,
  leaveOut,
  keep,
  change,
}: {
  name: string;
  grams: number;
  /** Taken out of the meal. */
  left: boolean;
  /** Missing when it is the only food. */
  leaveOut?: () => void;
  keep: () => void;
  change: () => void;
}) {
  const food = inSentence(name);
  return (
    <View
      style={{
        gap: 8,
        paddingHorizontal: 12,
        paddingTop: 8,
        paddingBottom: 12,
        backgroundColor: color.note,
        boxShadow: "0 2px 6px rgba(10,30,22,0.16)",
      }}
    >
      <Handwritten size={25}>{"Did you have the " + food + "?"}</Handwritten>
      <Text
        accessibilityLiveRegion="polite"
        style={{
          fontFamily: font.text,
          fontSize: 14,
          lineHeight: 20,
          color: color.noteInk,
        }}
      >
        {left
          ? "Left out. You can still add it back."
          : "It was hard to see, so " +
            (grams > 0 ? display(grams) + " g" : "this") +
            " is a guess."}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {leaveOut && (
          <Answer
            title="No"
            label={"Leave out the " + food}
            on={left}
            onPress={leaveOut}
          />
        )}
        <Answer
          title="Keep it"
          label={"Keep the " + food}
          on={!left}
          onPress={keep}
        />
        <Answer title="Change" label={"Change " + food} onPress={change} />
      </View>
    </View>
  );
}
