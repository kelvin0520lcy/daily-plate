import { Pressable, Text, View } from "react-native";
import { display, estimateNeeds, type Profile, type Values } from "@diary/core";
import { Avatar } from "../../ui/Avatar";
import { Action, color, styles as s } from "../../ui/controls";
import { activities, aims, labelOf, sexes } from "./choices";
import { Estimate } from "./Estimate";

/** The saved profile, to read. Changes are made on a page of their own. */
export function ProfileScreen({
  name,
  profile,
  today,
  goals,
  edit,
  editName,
  useEstimate,
}: {
  name?: string;
  profile?: Profile;
  today: string;
  goals: Values;
  edit: () => void;
  editName: () => void;
  useEstimate: () => void;
}) {
  const needs = profile && estimateNeeds(profile, Number(today.slice(0, 4)));
  const facts = profile && [
    ["Year of birth", String(profile.birthYear)],
    ["Height", display(profile.heightCm) + " cm"],
    ["Weight", display(profile.weightKg) + " kg"],
    ["Sex used by the formula", labelOf(sexes, profile.sex)],
    ["Usual activity", labelOf(activities, profile.activity)],
    ["Fitness goal", labelOf(aims, profile.aim)],
  ];
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar size={56} />
        <Text style={[s.heading, { flex: 1 }]}>{name ?? "No name yet"}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={editName}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: "center",
            paddingHorizontal: 8,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text style={[s.label, { color: color.green }]}>
            {name ? "Edit name" : "Add name"}
          </Text>
        </Pressable>
      </View>
      {facts ? (
        <View>
          {facts.map(([label, value]) => (
            <View
              key={label}
              accessible
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                columnGap: 12,
                paddingVertical: 11,
                borderBottomWidth: 1,
                borderColor: color.line,
              }}
            >
              <Text style={[s.text, { flexShrink: 1 }]}>{label}</Text>
              <Text style={[s.number, { flexShrink: 1, textAlign: "right" }]}>
                {value}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={s.text}>
          Add your height, weight and activity to see what you need each day.
        </Text>
      )}
      <Action
        title={profile ? "Edit details" : "Add details"}
        kind={profile ? "light" : "primary"}
        onPress={edit}
      />
      {needs && <Estimate needs={needs} goals={goals} />}
      {needs?.kind === "ready" && (
        <Action title="Use for my goals" onPress={useEstimate} />
      )}
    </>
  );
}
