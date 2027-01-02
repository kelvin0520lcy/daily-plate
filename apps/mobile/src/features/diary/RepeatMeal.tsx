import { useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import {
  amount,
  dayInSentence,
  display,
  listed,
  price,
  readable,
  readDecimal,
  totals,
} from "@diary/core";
import { PinnedAction } from "../../ui/ActionBar";
import { BringIntoView } from "../../ui/BringIntoView";
import { Action, color, styles as s } from "../../ui/controls";
import { Disclosure } from "../../ui/Disclosure";
import { FoodPicture } from "../../ui/FoodPicture";
import { Handwritten } from "../../ui/Handwritten";
import { KindPicker } from "../../ui/KindPicker";
import { MacroBar } from "../../ui/Macros";
import { StallSign } from "../../ui/StallSign";
import { Segments } from "../../ui/Segments";
import { ServingPicker } from "../capture";
import { mealSource, mealTitle } from "../catalogue/model";
import { bill, type Draft, review } from "./draft";
import { BillFields } from "./Editor";
import { fromMemory, pieceIn, type Remembered, servedIn } from "./memory";
import { MemoryPortion } from "./MemoryPortion";
import { kindOf, likelyEnergy } from "./model";
import { Details } from "./Summary";

type Checked = ReturnType<typeof review>;

/**
 * An earlier meal, ready to be saved again with its last portion and price, or
 * one from memory that still needs its portion.
 */
export function RepeatMeal({
  draft: first,
  today,
  start,
  save,
  edit,
  favourite,
  replace,
}: {
  draft: Draft;
  today: string;
  /** Asks for the portion from memory, beginning with this. */
  start?: Remembered;
  save: (draft: Draft) => void;
  /** Opens every food, with what was already changed here. */
  edit: (draft: Draft) => void;
  favourite: (checked: Checked) => void;
  /** Only for a meal that came from a favourite. */
  replace?: (checked: Checked) => void;
}) {
  const [draft, change] = useState(first);
  const [portion, remember] = useState(start);
  const [served] = useState(() => servedIn(first));
  const piece = start && pieceIn(served);
  // One piece stands in until the number is known.
  const each = !!piece && portion?.count === undefined;
  const [asked, ask] = useState(0);
  // The last usable version stays on show while a price is being typed.
  const [checked, setChecked] = useState(() => review(first, today));
  const [problem, setProblem] = useState("");
  function update(next: Draft) {
    change(next);
    try {
      setChecked(review(next, today));
      setProblem("");
    } catch (e) {
      setProblem((e as Error).message);
    }
  }
  const { command, items } = checked;
  const { purchase } = command;
  const adds =
    (purchase?.kind === "paid" || purchase?.kind === "estimated") &&
    purchase.cents > 0;
  // Leftovers were paid for with the first meal.
  const again =
    !start && !asked && (adds || draft.prepaid)
      ? bill({ ...draft, prepaid: false }).purchase
      : undefined;
  // A favourite keeps its price for the next time it is bought.
  const favoured = () =>
    again && draft.prepaid && !first.prepaid
      ? review({ ...draft, prepaid: false }, today)
      : checked;
  const { energy } = totals(items);
  const likely = !!draft.memory && !each && likelyEnergy(items);
  const { fontScale } = useWindowDimensions();
  const name = readable(command.caption || "") || mealTitle(items);
  const day = dayInSentence(draft.day, today);
  return (
    <>
      <Handwritten>
        {start ? "As you remember it" : "Same as last time?"}
      </Handwritten>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 14,
        }}
      >
        <FoodPicture
          photo={command.photo}
          name={name}
          packaged={items.length === 1 && !!items[0]!.barcode}
          size={82}
        />
        <View
          style={{
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 100 * Math.max(1, fontScale),
            gap: 5,
            alignItems: "flex-start",
          }}
        >
          <Text style={[s.title, { fontSize: 22, lineHeight: 27 }]}>
            {name}
          </Text>
          {!!command.stall && <StallSign name={command.stall} />}
          <Text style={s.note}>
            {listed(
              display(items.reduce((sum, food) => sum + food.amount, 0)) +
                (each ? " g each" : " g"),
              mealSource({ ...command, items }),
            )}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", marginLeft: "auto" }}>
          {energy.value !== null && energy.known < energy.count && (
            <Text style={s.note}>At least</Text>
          )}
          {!!likely && <Text style={s.note}>About</Text>}
          <Text maxFontSizeMultiplier={1.3} style={s.big}>
            {energy.value === null ? "–" : amount("energy", energy.value)}
          </Text>
          <Text style={s.note}>
            {energy.value === null
              ? "No calorie data"
              : each
                ? "kcal each"
                : "kcal"}
          </Text>
        </View>
      </View>
      {!!likely && (
        <Text accessibilityLiveRegion="polite" style={s.label}>
          Likely {likely}
        </Text>
      )}
      {!each && <MacroBar values={totals(items)} />}
      {portion ? (
        <MemoryPortion
          served={served}
          piece={piece}
          value={portion}
          change={(next) => {
            remember(next);
            update({ ...draft, ...fromMemory({ inputs: served }, next) });
          }}
        />
      ) : (
        <ServingPicker
          title="How much this time?"
          whole="The same"
          base={first.inputs.map((input) => readDecimal(input.amount))}
          current={draft.inputs.map((input) => readDecimal(input.amount))}
          choose={(weights) =>
            update({
              ...draft,
              inputs: draft.inputs.map((input, i) => ({
                ...input,
                amount: String(weights[i]!),
              })),
            })
          }
        />
      )}
      {again && (
        <View style={{ gap: 8 }}>
          <Text style={[s.heading, { fontSize: 17, lineHeight: 23 }]}>
            Price this time
          </Text>
          <Segments
            name="Price"
            choices={[
              ["again", "Add " + price(again).replace("Est.", "about")],
              ["paid", "Already paid"],
            ]}
            value={draft.prepaid ? "paid" : "again"}
            change={(way) => update({ ...draft, prepaid: way === "paid" })}
          />
        </View>
      )}
      <KindPicker
        value={kindOf(draft)}
        change={(kind) => update({ ...draft, kind })}
      />
      {asked > 0 && (
        <BringIntoView when={asked}>
          <View style={s.card}>
            <Text style={s.heading}>Price and place</Text>
            <BillFields draft={draft} change={update} />
          </View>
        </BringIntoView>
      )}
      {!!problem && (
        <Text accessibilityRole="alert" style={[s.text, { color: color.red }]}>
          {problem}
        </Text>
      )}
      <Action
        kind="light"
        title="Change foods or date"
        onPress={() => edit(draft)}
      />
      <Action
        kind="light"
        title="Save as favourite"
        disabled={!!problem || each}
        onPress={() => favourite(favoured())}
      />
      {replace && (
        <Action
          kind="light"
          title="Update saved meal"
          disabled={!!problem || each}
          onPress={() => replace(favoured())}
        />
      )}
      <Disclosure title="Ingredient details">
        <Details items={items} />
      </Disclosure>
      <PinnedAction
        title={"Add to " + day}
        note={each ? "Choose how many first" : "Not saved yet"}
        assumed={[
          {
            // Saving counts this again, which "last price" wouldn't say.
            title: adds ? "Will add" : "Price",
            value: adds
              ? price(purchase).replace("Est.", "about")
              : price(purchase)
                  .replace("Price unknown", "Unknown")
                  .replace("Prepaid", "Already paid"),
            named: purchase?.kind !== "prepaid",
            change: () => ask(asked + 1),
          },
        ]}
        disabled={!!problem || each}
        onPress={() => save(draft)}
      />
    </>
  );
}
