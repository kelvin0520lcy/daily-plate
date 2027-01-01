import {
  foodInput,
  inputCheck,
  inputFood,
  addRecipe,
  portionValues,
  nutrientText,
  projectedPrice,
  rename,
  titleText,
  type Draft,
  type Input,
  empty,
} from "./draft";
import { useState } from "react";
import { View, Text } from "react-native";
import {
  amount as shown,
  inSentence,
  keys,
  nutrients,
  price,
  totals,
  type Food,
} from "@diary/core";
import { BringIntoView } from "../../ui/BringIntoView";
import { Action, Field, styles as s } from "../../ui/controls";
import { DayPicker } from "../../ui/DayPicker";
import { KindPicker } from "../../ui/KindPicker";
import { WeightInput } from "../../ui/WeightInput";
import { SearchFoods, WeighedAs } from "../catalogue";
import { isReference, origin, scoops, shortName } from "../catalogue/model";
import { kindOf, shift } from "./model";
import { Total } from "./Summary";

const eatenNutrients = ["energy", "protein", "carbs", "fat", "sodium"] as const;

/** What the weight entered adds up to, updated with every key. */
function EatenAmount({ input }: { input: Input }) {
  const portion = portionValues(input);
  if (!portion || !Object.keys(portion).length) return null;
  const values = totals([{ scaled: portion }]);
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 10 }}>
      <Text style={s.label}>In {input.amount} g</Text>
      <Total values={values} />
      {values.sodium.value !== null && (
        <Text style={s.note}>
          Sodium {shown("sodium", values.sodium.value)} mg
        </Text>
      )}
    </View>
  );
}

/** A known food only needs its weight. The values behind it stay put. */
function KnownFood({
  food,
  input,
  prefix,
  update,
  edit,
}: {
  food: Food;
  input: Input;
  prefix: string;
  update: (input: Input) => void;
  edit: () => void;
}) {
  const guide = scoops(food);
  return (
    <>
      <Text style={s.heading}>{shortName(food)}</Text>
      <WeightInput
        name={prefix + " eaten"}
        value={input.amount}
        change={(amount) => update({ ...input, amount })}
        tick={10}
        fallback={100}
      />
      <WeighedAs
        food={food}
        swap={(other) => update({ ...foodInput(other), amount: input.amount })}
      />
      {guide && (
        <View style={[s.row, { gap: 6 }]}>
          {guide.choices.map((choice) => (
            <View key={choice.label} style={{ flexGrow: 1 }}>
              <Action
                title={choice.label}
                kind={
                  Number(input.amount) === choice.grams ? "primary" : "light"
                }
                onPress={() =>
                  update({ ...input, amount: String(choice.grams) })
                }
              />
            </View>
          ))}
        </View>
      )}
      <EatenAmount input={input} />
      <Text style={s.note}>
        Per 100 g:{" "}
        {eatenNutrients
          .filter((key) => food.values[key] !== undefined)
          .map(
            (key) =>
              shown(key, food.values[key]!) +
              " " +
              nutrients[key].unit +
              (key === "energy" ? "" : " " + inSentence(nutrients[key].label)),
          )
          .join(", ")}
        . {origin(food)}.
      </Text>
      <Action
        kind="light"
        title="Edit these values"
        label={"Edit values for " + prefix}
        onPress={edit}
      />
    </>
  );
}

function ItemEditor({
  input,
  personal,
  index,
  update,
  expand,
  remove,
  search,
}: {
  input: Input;
  /** Starts with the search open. */
  search: boolean;
  personal: Food[];
  index: number;
  update: (input: Input) => void;
  expand: (foods: Food[], name: string) => void;
  remove?: () => void;
}) {
  const [more, setMore] = useState(false);
  const [editing, edit] = useState(false);
  const prefix = "Food " + (index + 1);
  const food = inputFood(input);
  const known = !editing && food && isReference(food) ? food : undefined;
  return (
    <View style={s.card}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>{prefix}</Text>
        {remove && (
          <Action
            kind="light"
            title="Remove"
            label={"Remove " + prefix}
            onPress={remove}
          />
        )}
      </View>
      {input.batch ? (
        <>
          <Text style={s.heading}>{input.name}</Text>
          <Text style={s.note}>
            Adjust your portion of this {input.basis} g batch. Edit ingredients
            in Meals.
          </Text>
          <View style={s.row}>
            <Field
              numeric
              title="Eaten (g)"
              label={prefix + " eaten grams"}
              value={input.amount}
              change={(amount) => update({ ...input, amount })}
            />
          </View>
          <EatenAmount input={input} />
        </>
      ) : (
        <>
          <SearchFoods
            // A scanned product has answered the search.
            key={input.barcode}
            start={search}
            expand={expand}
            personal={personal}
            choose={(food) => {
              edit(false);
              update(foodInput(food));
            }}
          />
          {known ? (
            <KnownFood
              food={known}
              input={input}
              prefix={prefix}
              update={update}
              edit={() => edit(true)}
            />
          ) : (
            <>
              {input.barcode && (
                <View style={s.row}>
                  <Text style={s.kicker}>{input.barcode}</Text>
                  <Action
                    kind="light"
                    title="Unlink code"
                    onPress={() => update({ ...input, barcode: undefined })}
                  />
                </View>
              )}
              {input.source && (
                <Text style={s.note}>
                  USDA food {input.source.id}, {input.source.revision}
                </Text>
              )}
              <View style={s.row}>
                <Field
                  title="Name"
                  label={prefix + " name"}
                  placeholder="e.g. Peanut butter"
                  value={input.name}
                  change={(name) =>
                    update({ ...input, name, source: undefined })
                  }
                />
              </View>
              <View style={[s.row, { alignItems: "flex-end" }]}>
                <Field
                  numeric
                  title="Label values are for (g)"
                  label={prefix + " label grams"}
                  value={input.basis}
                  change={(basis) =>
                    update({ ...input, basis, source: undefined })
                  }
                />
                <Field
                  numeric
                  title="Eaten (g)"
                  label={prefix + " eaten grams"}
                  value={input.amount}
                  change={(amount) => update({ ...input, amount })}
                />
              </View>
              <Text style={s.note}>
                Enter the label values. Leave unknown nutrients blank. For a
                drink labelled in mL, use mL in both boxes instead of grams.
              </Text>
              <View style={s.row}>
                {keys.slice(0, more ? keys.length : 2).map((key) => (
                  <Field
                    key={key}
                    numeric
                    title={
                      nutrients[key].label + " (" + nutrients[key].unit + ")"
                    }
                    label={prefix + " " + nutrients[key].label}
                    value={nutrientText(input.values[key])}
                    placeholder="—"
                    change={(text) =>
                      update({
                        ...input,
                        source: undefined,
                        values: { ...input.values, [key]: text },
                      })
                    }
                  />
                ))}
              </View>
              {inputCheck(input) && (
                <Text style={s.note}>{inputCheck(input)}</Text>
              )}
              <EatenAmount input={input} />
              <Action
                kind="light"
                label={prefix + (more ? " fewer nutrients" : " more nutrients")}
                title={more ? "Fewer nutrients" : "More nutrients"}
                onPress={() => setMore(!more)}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}
/** What the meal cost and where, for the form and for a saved meal. */
export function BillFields({
  draft,
  change,
}: {
  draft: Draft;
  change: (draft: Draft) => void;
}) {
  return (
    <>
      <View style={s.row}>
        {(["SGD", "MYR", "Prepaid", "Price unknown"] as const).map((c) => (
          <Action
            key={c}
            title={c}
            kind={
              (
                draft.unknownPrice
                  ? c === "Price unknown"
                  : draft.prepaid
                    ? c === "Prepaid"
                    : c === draft.currency
              )
                ? "primary"
                : "light"
            }
            onPress={() =>
              change({
                ...draft,
                prepaid: c === "Prepaid",
                currency:
                  c === "Prepaid" || c === "Price unknown" ? draft.currency : c,
                unknownPrice: c === "Price unknown",
              })
            }
          />
        ))}
      </View>
      {!draft.unknownPrice && !draft.prepaid && (
        <View style={s.row}>
          <Field
            numeric
            title={"Price (" + draft.currency + ")"}
            label={"Meal price in " + draft.currency}
            placeholder="Estimate automatically"
            value={draft.cost ?? ""}
            change={(cost) => change({ ...draft, cost })}
          />
        </View>
      )}
      <View style={s.row}>
        <Field
          title="Stall or place"
          placeholder="Optional"
          value={draft.stall ?? ""}
          change={(stall) => change({ ...draft, stall })}
        />
      </View>
      <Text style={s.note}>
        {draft.unknownPrice
          ? "Excluded from spending until you add a price."
          : draft.prepaid
            ? "Already paid. Excluded from daily cash spending."
            : draft.cost?.trim()
              ? "Enter 0 for a free meal."
              : price(projectedPrice(draft)) + " if blank. Enter 0 for free."}
      </Text>
    </>
  );
}
export function Editor({
  draft,
  personal,
  change,
  today,
  dated = true,
  at,
  search = false,
}: {
  draft: Draft;
  /** The food that was tapped, brought into view. */
  at?: number;
  /** Opens the search of the first food. */
  search?: boolean;
  personal: Food[];
  change: (draft: Draft) => void;
  today: string;
  /** A favourite belongs to no day. */
  dated?: boolean;
}) {
  const inputs = draft.inputs;
  const date = (day: string) => change({ ...draft, day });
  return (
    <>
      {dated && (
        <View style={s.card}>
          <DayPicker
            title="Meal date"
            value={draft.day}
            today={today}
            change={date}
          />
          <View style={s.row}>
            <Action
              kind={draft.day === today ? "primary" : "light"}
              title="Today"
              onPress={() => date(today)}
            />
            <Action
              kind={draft.day === shift(today, -1) ? "primary" : "light"}
              title="Yesterday"
              onPress={() => date(shift(today, -1))}
            />
          </View>
          <KindPicker
            value={kindOf(draft)}
            change={(kind) => change({ ...draft, kind })}
          />
        </View>
      )}
      {dated &&
        !inputs[0]?.batch &&
        (inputs.length > 1 || !!titleText(draft)) && (
          <View style={s.row}>
            <Field
              title="Meal name"
              placeholder="Optional, such as Laksa"
              value={titleText(draft)}
              change={(name) => change(rename(draft, name))}
            />
          </View>
        )}
      {inputs.map((input, i) => (
        <BringIntoView key={i} when={i === at}>
          <ItemEditor
            personal={personal}
            search={search && i === 0}
            input={input}
            index={i}
            expand={(foods, name) => change(addRecipe(draft, i, foods, name))}
            update={(item) =>
              change({
                ...draft,
                inputs: inputs.map((old, j) => (i === j ? item : old)),
              })
            }
            remove={
              inputs.length > 1
                ? () =>
                    change({
                      ...draft,
                      inputs: inputs.filter((_, j) => i !== j),
                    })
                : undefined
            }
          />
        </BringIntoView>
      ))}
      {!inputs[0]?.batch && (
        <Action
          kind="light"
          title="Add food"
          onPress={() => change({ ...draft, inputs: [...inputs, empty()] })}
        />
      )}
      <View style={s.card}>
        <Text style={s.heading}>The bill</Text>
        <BillFields draft={draft} change={change} />
      </View>
    </>
  );
}
