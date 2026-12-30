import { amount, display, readDecimal, scale, type Food } from "@diary/core";
import { View, Text, Pressable } from "react-native";
import { Action, Field, color, styles as s } from "../../../ui/controls";
import { shortName } from "../../catalogue/model";
import { fraction } from "../estimation/measurement";
import { spoonGuide } from "../estimation/seasoning";
import { PortionGuide } from "./PortionGuide";

export function IngredientRow({
  food,
  grams,
  detail,
  open,
  toggle,
  change,
  remove,
}: {
  food: Food;
  grams: string;
  detail?: string;
  open: boolean;
  toggle: () => void;
  change: (v: string) => void;
  remove?: () => void;
}) {
  const label = shortName(food);
  const eaten = readDecimal(grams);
  const valid = eaten > 0 && eaten <= 10000;
  const scaled =
    valid && Object.keys(food.values).length
      ? scale({ ...food, amount: eaten }).scaled
      : undefined;
  const half = fraction([eaten], 0.5)?.[0];
  const spoons = spoonGuide(food);
  const condiment =
    !!spoons || /\b(sauce|gravy|sambal|dressing|oil)\b/i.test(label);
  const impact = scaled
    ? amount("energy", scaled.energy ?? null) +
      " kcal, " +
      (condiment && scaled.sodium != null && scaled.sodium > 0
        ? amount("sodium", scaled.sodium) + " mg sodium"
        : display(scaled.protein ?? null) + " g protein")
    : "";
  return (
    <View
      style={{
        borderBottomWidth: 1,
        borderColor: color.line,
        backgroundColor: open ? "#F8EED6" : "#FFFDF6",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Adjust " + label}
        accessibilityHint={
          (valid ? grams + " grams" : "Check weight") + " " + impact
        }
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={({ pressed }) => [
          s.row,
          {
            paddingHorizontal: 12,
            paddingVertical: 11,
            opacity: pressed ? 0.65 : 1,
          },
        ]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.number}>{label}</Text>
          {!!impact && <Text style={s.note}>{impact}</Text>}
        </View>
        <Text
          style={[
            s.label,
            { color: valid ? color.green : color.red, maxWidth: "36%" },
          ]}
        >
          {valid ? grams + " g" : "Check"}
        </Text>
        <Text style={{ fontSize: 21, color: color.green }}>
          {open ? "−" : "+"}
        </Text>
      </Pressable>
      {open && (
        <View style={{ gap: 8, paddingHorizontal: 12, paddingBottom: 12 }}>
          {!!detail && <Text style={s.note}>{detail}</Text>}
          {spoons ? (
            <>
              <Text style={s.note}>Estimate {spoons.description}.</Text>
              <View style={[s.row, { gap: 5 }]}>
                {spoons.choices.map((c) => (
                  <Pressable
                    key={c.label}
                    accessibilityRole="button"
                    accessibilityLabel={c.label}
                    accessibilityState={{ selected: c.grams === eaten }}
                    onPress={() => change(String(c.grams))}
                    style={{
                      flexGrow: 1,
                      minWidth: 58,
                      minHeight: 48,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        eaten === c.grams ? color.green : color.paper,
                      borderRadius: 10,
                    }}
                  >
                    <Text
                      style={[
                        s.label,
                        { color: eaten === c.grams ? color.paper : color.ink },
                      ]}
                    >
                      {c.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <PortionGuide food={food} label={label} choose={change} />
          )}
          <View style={[s.row, { alignItems: "flex-end", gap: 6 }]}>
            <Field
              numeric
              title="Grams"
              label={label + " grams"}
              value={grams}
              change={change}
            />
            <Action
              kind="light"
              title="Half"
              label={"Half " + label}
              disabled={!valid || !half}
              onPress={() => change(String(half))}
            />
            {remove && (
              <Action
                title="Remove"
                label={"Remove " + label}
                kind="light"
                onPress={remove}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );
}
