import { useState } from "react";
import { Text, View } from "react-native";
import { color, styles as s } from "../../ui/controls";
import { Segments } from "../../ui/Segments";
import type { Appearance, AppearanceSetting } from "./model";

const choices: [Appearance, string][] = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "System"],
];

export function AppearanceChoice({ setting }: { setting: AppearanceSetting }) {
  const [value, setValue] = useState(setting.read);
  const [kept, setKept] = useState(true);
  return (
    <View
      style={{
        gap: 10,
        paddingVertical: 14,
        borderTopWidth: 1,
        borderColor: color.line,
      }}
    >
      <View>
        <Text style={s.number}>Appearance</Text>
        <Text style={s.note}>System follows your phone’s setting</Text>
      </View>
      <Segments
        name="Appearance"
        choices={choices}
        value={value}
        change={(next) => {
          setValue(next);
          setKept(setting.choose(next));
        }}
      />
      {!kept && (
        <Text accessibilityRole="alert" style={s.note}>
          Couldn’t save this choice. It lasts until the app closes.
        </Text>
      )}
    </View>
  );
}
