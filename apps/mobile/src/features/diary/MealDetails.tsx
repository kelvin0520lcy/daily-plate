import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { dayName, listed, price, readable } from "@diary/core";
import { BringIntoView } from "../../ui/BringIntoView";
import { Disclosure } from "../../ui/Disclosure";
import { useKeyboardOpen } from "../../ui/useKeyboardOpen";
import { Action, color, Field, styles as s } from "../../ui/controls";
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

/** For meals from before dishes had names, or typed in without one. */
function NameMeal({ save }: { save: (name: string) => void }) {
  const [name, setName] = useState<string>();
  const [error, setError] = useState("");
  const typing = useKeyboardOpen();
  if (name === undefined)
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setName("")}
        style={{ minHeight: 48, justifyContent: "center" }}
      >
        <Text style={[s.label, { color: color.green }]}>Name this meal</Text>
      </Pressable>
    );
  function submit(text: string) {
    try {
      save(text.trim());
    } catch (e) {
      setError(
        e instanceof StaleMeal
          ? e.message
          : "Couldn’t save the name. Try again.",
      );
    }
  }
  return (
    <BringIntoView when={typing}>
      <View style={s.card}>
        <View style={s.row}>
          <Field
            title="Meal name"
            placeholder="Such as Laksa"
            value={name}
            change={setName}
            asked={1}
          />
        </View>
        <Text style={s.note}>
          Today and Meals will show this name. The foods and numbers stay the
          same.
        </Text>
        {!!error && (
          <Text
            accessibilityRole="alert"
            style={[s.text, { color: color.red }]}
          >
            {error}
          </Text>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Action
              title="Save name"
              disabled={!name.trim()}
              onPress={() => submit(name)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Action
              title="Cancel"
              kind="light"
              onPress={() => {
                setName(undefined);
                setError("");
              }}
            />
          </View>
        </View>
      </View>
    </BringIntoView>
  );
}

export function MealDetails({
  meal,
  today,
  saveAsFavourite,
  savePrice,
  saveName,
  edit,
  copy,
  remove,
}: {
  meal: Meal;
  today: string;
  saveAsFavourite: () => void;
  /** Throws when the meal could not be saved. */
  savePrice: (cost: Cost) => void;
  /** Throws when the meal could not be saved. */
  saveName: (name: string) => void;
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
      {/* One food already names its meal. */}
      {!meal.caption?.trim() && meal.items.length > 1 && (
        <NameMeal save={saveName} />
      )}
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
