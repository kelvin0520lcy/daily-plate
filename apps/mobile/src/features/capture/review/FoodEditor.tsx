import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { readDecimal, type Food } from "@diary/core";
import { BringIntoView } from "../../../ui/BringIntoView";
import { Action, color, Field, styles as s } from "../../../ui/controls";
import { FoodMatches } from "../../catalogue";
import { shortName } from "../../catalogue/model";
import { fraction } from "../estimation/measurement";
import { spoonGuide } from "../estimation/seasoning";
import { PortionGuide } from "./PortionGuide";

/** A search result holds display notes that must not reach the diary. */
const plain = ({ name, basis, amount, values, source, barcode }: Food) => ({
  name,
  basis,
  amount,
  values,
  ...(source && { source }),
  ...(barcode && { barcode }),
});

/** Corrects one food on the photo: what it is, how much, or not there at all. */
export function FoodEditor({
  food,
  grams,
  detail,
  fresh,
  personal,
  change,
  replace,
  remove,
  mark,
}: {
  food: Food;
  grams: string;
  detail?: string;
  fresh: boolean;
  personal: Food[];
  change: (grams: string) => void;
  replace: (food: Food) => void;
  remove?: () => void;
  mark?: () => void;
}) {
  const label = shortName(food);
  const [name, setName] = useState(label);
  const eaten = readDecimal(grams);
  const valid = eaten > 0 && eaten <= 10000;
  const half = fraction([eaten], 0.5)?.[0];
  const spoons = spoonGuide(food);
  const typed = name.trim();
  const renamed = !!typed && typed !== label;
  return (
    <View style={{ paddingBottom: 12 }}>
      <BringIntoView when={renamed || fresh}>
        <View style={s.row}>
          <Field
            title="Food"
            label={label + " name"}
            value={name}
            change={setName}
          />
        </View>
        {renamed ? (
          <>
            <Text style={s.note}>
              Pick a match to update the nutrients. The weight stays the same.
            </Text>
            <FoodMatches
              query={typed}
              personal={personal}
              none="No match for this name."
              choose={(match) =>
                replace({ ...plain(match), amount: food.amount })
              }
            />
            <Action
              title="Only change the name"
              kind="light"
              onPress={() => {
                // A changed name no longer matches its reference entry.
                const { source: _source, ...rest } = food;
                replace({
                  ...rest,
                  name: typed.slice(0, 1).toUpperCase() + typed.slice(1),
                });
              }}
            />
            <Action
              title="Keep the old name"
              kind="light"
              onPress={() => setName(label)}
            />
          </>
        ) : (
          <>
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
                          {
                            color: eaten === c.grams ? color.paper : color.ink,
                          },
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
            </View>
            {(mark || remove) && (
              <View style={s.row}>
                {mark && (
                  <Action
                    title="Mark on photo"
                    label={"Mark " + label + " on photo"}
                    kind="light"
                    onPress={mark}
                  />
                )}
                {remove && (
                  <Action
                    title="Remove"
                    label={"Remove " + label}
                    kind="light"
                    onPress={remove}
                  />
                )}
              </View>
            )}
          </>
        )}
      </BringIntoView>
    </View>
  );
}

/** Finds a food the photo estimate missed. */
export function AddFood({
  personal,
  add,
  enter,
  close,
}: {
  personal: Food[];
  add: (food: Food) => void;
  /** Opens the full form, for a food with its own label. */
  enter?: () => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  return (
    <BringIntoView when={!!query.trim()}>
      <View style={s.row}>
        <Field
          title="What’s missing?"
          value={query}
          placeholder="Such as fried egg or sambal"
          change={setQuery}
        />
      </View>
      {!!query.trim() && (
        <FoodMatches
          query={query}
          personal={personal}
          none="No match. You can enter it from its label."
          choose={(food) => add(plain(food))}
        />
      )}
      <View style={s.row}>
        {enter && (
          <Action title="Enter from label" kind="light" onPress={enter} />
        )}
        <Action title="Close" kind="light" onPress={close} />
      </View>
    </BringIntoView>
  );
}
