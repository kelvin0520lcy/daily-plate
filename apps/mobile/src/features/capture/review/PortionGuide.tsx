import { useState } from "react";
import { View, Text } from "react-native";
import type { Food } from "@diary/core";
import { Action, styles as s } from "../../../ui/controls";
import { portionGuide } from "../estimation/household";
export function PortionGuide({
  food,
  label,
  choose,
}: {
  food: Food;
  label: string;
  choose: (value: string) => void;
}) {
  const [open, toggle] = useState(false);
  const guide = portionGuide(food);
  if (!guide) return null;
  return (
    <>
      <Action
        kind="light"
        title={open ? "Close guide" : "Portion guide"}
        label={(open ? "Close guide for " : "Portion guide for ") + label}
        onPress={() => toggle(!open)}
      />
      {open && (
        <>
          <Text style={s.note}>
            USDA estimate for {guide.description}. Choose the closest amount.
          </Text>
          <View style={s.row}>
            {guide.choices.map((c) => (
              <Action
                key={c.label}
                kind="light"
                title={c.label}
                onPress={() => {
                  choose(String(c.grams));
                  toggle(false);
                }}
              />
            ))}
          </View>
        </>
      )}
    </>
  );
}
