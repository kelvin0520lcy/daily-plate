import {
  foodInput,
  inputCheck,
  inputFood,
  portionValues,
  nutrientText,
  projectedPrice,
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
  type Food,
} from "@diary/core";
import { Action, Field, styles as s } from "../../ui/controls";
import { DayPicker } from "../../ui/DayPicker";
import { SearchFoods } from "../catalogue";
import {
  isReference,
  rawOrCooked,
  scoops,
  shortName,
  weighing,
} from "../catalogue/model";
import { shift } from "./model";

const eatenNutrients = ["energy", "protein", "carbs", "fat", "sodium"] as const;

/** What the weight entered adds up to, updated with every key. */
function EatenAmount({ input }: { input: Input }) {
  const portion = portionValues(input);
  if (!portion) return null;
  const known = eatenNutrients.filter((key) => portion[key] !== undefined);
  const text = (key: (typeof eatenNutrients)[number]) =>
    shown(key, portion[key]!) + " " + nutrients[key].unit;
  const [first, ...rest] = known;
  if (!first) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
      <Text style={s.label}>In {input.amount} g</Text>
      <Text style={s.number}>
        {text(first)}
        {first === "energy" ? "" : " " + inSentence(nutrients[first].label)}
      </Text>
      {rest.length > 0 && (
        <Text style={s.text}>
          {rest
            .map((key) => text(key) + " " + inSentence(nutrients[key].label))
            .join(", ")}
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
  const pair = rawOrCooked(food);
  const note = weighing(food);
  const guide = scoops(food);
  return (
    <>
      <Text style={s.heading}>{shortName(food)}</Text>
      {note && <Text style={s.note}>{note}</Text>}
      {pair && (
        <Action
          kind="light"
          title={
            "I weighed it " +
            (pair.state === "cooked" ? "before" : "after") +
            " cooking"
          }
          onPress={() =>
            update({ ...foodInput(pair.other), amount: input.amount })
          }
        />
      )}
      {guide && (
        <View style={s.row}>
          {guide.choices.map((choice) => (
            <Action
              key={choice.label}
              title={choice.label}
              kind={Number(input.amount) === choice.grams ? "primary" : "light"}
              onPress={() => update({ ...input, amount: String(choice.grams) })}
            />
          ))}
        </View>
      )}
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
        . From USDA FoodData Central.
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
}: {
  input: Input;
  personal: Food[];
  index: number;
  update: (input: Input) => void;
  expand: (foods: Food[]) => void;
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
                Enter the label values. Leave unknown nutrients blank.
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
export function Editor({
  draft,
  personal,
  change,
  today,
  dated = true,
}: {
  draft: Draft;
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
        </View>
      )}
      {inputs.map((input, i) => (
        <ItemEditor
          personal={personal}
          key={i}
          input={input}
          index={i}
          expand={(foods) =>
            change({
              ...draft,
              inputs: [
                ...inputs.slice(0, i),
                ...foods.map(foodInput),
                ...inputs.slice(i + 1),
              ],
            })
          }
          update={(item) =>
            change({
              ...draft,
              inputs: inputs.map((old, j) => (i === j ? item : old)),
            })
          }
          remove={
            inputs.length > 1
              ? () =>
                  change({ ...draft, inputs: inputs.filter((_, j) => i !== j) })
              : undefined
          }
        />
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
                    c === "Prepaid" || c === "Price unknown"
                      ? draft.currency
                      : c,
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
      </View>
    </>
  );
}
