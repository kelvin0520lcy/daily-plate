import { Pressable, Text, View } from "react-native";
import { styles as s, color } from "../../../ui/controls";
import { display } from "@diary/core";

import { brothAmount, type Share } from "../estimation/broth";
export function BrothPicker({
  grams,
  share,
  choose,
}: {
  grams: number;
  share: Share;
  choose: (value: Share) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>How much broth did you drink?</Text>
      <View style={[s.row, { gap: 6 }]}>
        {([0, 0.5, 1] as const).map((value, i) => {
          const selected = share === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={
                ["No broth", "Half the broth", "All the broth"][i]
              }
              accessibilityState={{ selected }}
              onPress={() => choose(value)}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? color.green : color.soft,
              }}
            >
              <Text
                style={[s.label, { color: selected ? color.paper : color.ink }]}
              >
                {["None", "Half", "All"][i]}
              </Text>
              <Text
                style={[
                  s.note,
                  { color: selected ? color.paper : color.muted },
                ]}
              >
                {display(brothAmount(grams, value))} g
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
