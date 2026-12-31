import { useState } from "react";
import { Text, View } from "react-native";
import { dayName, listed, price, readable } from "@diary/core";
import { Disclosure } from "../../ui/Disclosure";
import { Action, color, styles as s } from "../../ui/controls";
import { PhotoReview } from "../capture";
import { mealSource, mealTitle } from "../catalogue/model";
import { bill, startDraft, type Cost, type Draft } from "./draft";
import { BillFields } from "./Editor";
import { StaleMeal, trustedLabels, type Meal } from "./model";
import { Details, FoodBars, Summary } from "./Summary";

/** The price, corrected in place without opening the foods. */
function Price({ meal, save }: { meal: Meal; save: (cost: Cost) => void }) {
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState("");
  if (!draft)
    return (
      <View
        style={[
          s.row,
          { alignItems: "center", justifyContent: "space-between" },
        ]}
      >
        <Text style={s.number}>{price(meal.purchase)}</Text>
        <Action
          title="Edit price"
          kind="light"
          onPress={() => setDraft(startDraft(meal.day, () => meal.id, meal))}
        />
      </View>
    );
  function submit(edited: Draft) {
    try {
      save(bill(edited));
      setDraft(undefined);
      setError("");
    } catch (e) {
      setError(
        e instanceof StaleMeal
          ? e.message
          : "Couldn’t save the price. Check it and try again.",
      );
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.heading}>Edit price</Text>
      <BillFields draft={draft} change={setDraft} />
      {!!error && (
        <Text accessibilityRole="alert" style={[s.text, { color: color.red }]}>
          {error}
        </Text>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Action title="Save price" onPress={() => submit(draft)} />
        </View>
        <View style={{ flex: 1 }}>
          <Action
            title="Cancel"
            kind="light"
            onPress={() => {
              setDraft(undefined);
              setError("");
            }}
          />
        </View>
      </View>
    </View>
  );
}

export function MealDetails({
  meal,
  today,
  saveAsFavourite,
  savePrice,
  edit,
  copy,
  remove,
}: {
  meal: Meal;
  today: string;
  saveAsFavourite: () => void;
  /** Throws when the meal could not be saved. */
  savePrice: (cost: Cost) => void;
  edit: () => void;
  copy: () => void;
  remove: () => void;
}) {
  const labels = trustedLabels(meal);
  const heading = (
    <View style={{ gap: 2 }}>
      <Text style={s.title}>
        {readable(meal.caption || "") || mealTitle(meal.items)}
      </Text>
      <Text style={s.note}>
        {listed(dayName(meal.day, today), meal.stall, mealSource(meal))}
      </Text>
    </View>
  );
  const facts = (
    <View style={{ gap: 14 }}>
      <Price meal={meal} save={savePrice} />
      <Summary items={meal.items} />
    </View>
  );
  return (
    <>
      {!meal.photo && heading}
      {!meal.photo && facts}
      {meal.photo ? (
        <PhotoReview
          photo={meal.photo}
          rows={meal.items.map((food, id) => ({ food, id, ...labels?.[id] }))}
          summary={facts}
        >
          {heading}
        </PhotoReview>
      ) : (
        <FoodBars items={meal.items} />
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Action title="Edit" onPress={edit} />
        </View>
        <View style={{ flex: 1 }}>
          <Action title="Log again" kind="light" onPress={copy} />
        </View>
      </View>
      <Action
        title="Save as favourite"
        kind="light"
        onPress={saveAsFavourite}
      />
      <Disclosure title="Ingredient details">
        <Details items={meal.items} />
      </Disclosure>
      <Action title="Delete" kind="danger" onPress={remove} />
    </>
  );
}
