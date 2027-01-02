import { useEffect, useState } from "react";
import {
  Keyboard,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  amount,
  dayName,
  display,
  kindNames,
  listed,
  type MealKind,
  price,
  readable,
  totals,
} from "@diary/core";
import { PinnedAction } from "../../ui/ActionBar";
import { BringIntoView } from "../../ui/BringIntoView";
import { Disclosure } from "../../ui/Disclosure";
import { useKeyboardOpen } from "../../ui/useKeyboardOpen";
import { Action, color, Field, styles as s } from "../../ui/controls";
import { FoodPicture, TapedPhoto } from "../../ui/FoodPicture";
import { Handwritten } from "../../ui/Handwritten";
import { Header, onHeader, RoundButton } from "../../ui/Header";
import { KindPicker } from "../../ui/KindPicker";
import { StallSign } from "../../ui/StallSign";
import { brand, font } from "../../ui/theme";
import { MarkedPhoto } from "../capture";
import { mealSource, mealTitle } from "../catalogue/model";
import { bill, startDraft, type Cost, type Draft } from "./draft";
import { BillFields } from "./Editor";
import {
  kindOf,
  likelyEnergy,
  StaleMeal,
  trustedLabels,
  type Meal,
} from "./model";
import { Details, FoodTable, Summary } from "./Summary";

/** The price, corrected in place without opening the foods. */
function Price({
  meal,
  save,
  busy,
}: {
  meal: Meal;
  save: (cost: Cost) => void;
  /** Told when its fields open and close. */
  busy: (on: boolean) => void;
}) {
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState("");
  // Each attempt that fails shows the reason again.
  const [tries, setTries] = useState(1);
  const open = !!draft;
  useEffect(() => {
    busy(open);
    return () => busy(false);
  }, [busy, open]);
  if (!draft)
    return (
      <Action
        title="Edit price"
        kind="light"
        onPress={() => setDraft(startDraft(meal.day, () => meal.id, meal))}
      />
    );
  function submit(edited: Draft) {
    try {
      save(bill(edited));
      setDraft(undefined);
      setError("");
    } catch (e) {
      Keyboard.dismiss();
      setTries(tries + 1);
      setError(
        e instanceof StaleMeal
          ? e.message
          : "Couldn’t save the price. Check it and try again.",
      );
    }
  }
  return (
    <BringIntoView when={tries}>
      <View style={s.card}>
        <Text style={s.heading}>Edit price</Text>
        {!!error && (
          <Text
            accessibilityRole="alert"
            style={[s.text, { color: color.red }]}
          >
            {error}
          </Text>
        )}
        <BillFields draft={draft} change={setDraft} />
      </View>
      {/* Pinned, so that the keyboard never covers them. */}
      <PinnedAction
        title="Save price"
        onPress={() => submit(draft)}
        other={{
          title: "Cancel",
          onPress: () => {
            setDraft(undefined);
            setError("");
          },
        }}
      />
    </BringIntoView>
  );
}

/** For meals from before dishes had names, or typed in without one. */
function NameMeal({
  save,
  busy,
}: {
  save: (name: string) => void;
  /** Told when its field opens and closes. */
  busy: (on: boolean) => void;
}) {
  const [name, setName] = useState<string>();
  const [error, setError] = useState("");
  const typing = useKeyboardOpen();
  const open = name !== undefined;
  useEffect(() => {
    busy(open);
    return () => busy(false);
  }, [busy, open]);
  if (name === undefined)
    return (
      <Action title="Name this meal" kind="light" onPress={() => setName("")} />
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

/** Moves the meal to another part of the day with one tap. */
function Kind({ meal, save }: { meal: Meal; save: (kind: MealKind) => void }) {
  const [error, setError] = useState("");
  const kind = kindOf(meal);
  return (
    <View style={{ gap: 8 }}>
      <KindPicker
        title="Which meal was this?"
        value={kind}
        note={
          meal.kind || !kind
            ? undefined
            : "Sorted by the time it was logged. Tap one to set it."
        }
        change={(next) => {
          if (next === meal.kind) return;
          try {
            save(next);
            setError("");
          } catch (e) {
            setError(
              e instanceof StaleMeal
                ? e.message
                : "Couldn’t move this meal. Try again.",
            );
          }
        }}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={[s.text, { color: color.red }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

export function MealDetails({
  meal,
  today,
  leave,
  saveAsFavourite,
  savePrice,
  saveName,
  saveKind,
  edit,
  copy,
  remove,
}: {
  meal: Meal;
  today: string;
  leave: () => void;
  saveAsFavourite: () => void;
  /** Throws when the meal could not be saved. */
  savePrice: (cost: Cost) => void;
  /** Throws when the meal could not be saved. */
  saveName: (name: string) => void;
  /** Throws when the meal could not be saved. */
  saveKind: (kind: MealKind) => void;
  /** Opens the form, at one food when it was tapped. */
  edit: (food?: number) => void;
  /** Opens a copy for today. Nothing is saved yet. */
  copy: () => void;
  remove: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [large, enlarge] = useState(false);
  const [focus, inspect] = useState<number | null>(null);
  // The button at the bottom would cover the fields and what saves them.
  const [naming, setNaming] = useState(false);
  const [pricing, setPricing] = useState(false);
  const labels = trustedLabels(meal);
  const marked = !!labels?.some((label) => label.point);
  const name = readable(meal.caption || "") || mealTitle(meal.items);
  const { energy } = totals(meal.items);
  const kind = kindOf(meal);
  // Large letters go under the photo, where they have the whole width.
  const stacked = width < 320 * fontScale;
  const print = Math.min(180, (width - 32) * (stacked ? 0.6 : 0.46));
  return (
    <>
      <Header>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginHorizontal: -10,
          }}
        >
          <RoundButton icon="Back" label="Back" onPress={leave} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit"
            onPress={() => edit()}
            style={{
              minHeight: 48,
              paddingHorizontal: 12,
              justifyContent: "center",
            }}
          >
            <Text style={[onHeader.text, { fontFamily: font.bold }]}>Edit</Text>
          </Pressable>
        </View>
        <View
          style={{
            flexDirection: stacked ? "column" : "row",
            alignItems: stacked ? "flex-start" : "center",
            gap: stacked ? 18 : 22,
            paddingTop: 12,
            paddingLeft: 4,
            paddingBottom: 6,
          }}
        >
          {meal.photo ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                large ? "Reduce meal photo" : "Enlarge meal photo"
              }
              accessibilityState={{ expanded: large }}
              onPress={() => enlarge(!large)}
            >
              <TapedPhoto
                photo={meal.photo}
                width={print}
                height={print * 1.1}
                turn={-3}
              />
            </Pressable>
          ) : (
            <FoodPicture
              name={name}
              packaged={meal.items.length === 1 && !!meal.items[0]!.barcode}
              size={print * 0.85}
            />
          )}
          <View
            style={{ flex: stacked ? undefined : 1, alignItems: "flex-start" }}
          >
            <Text style={onHeader.note}>
              {listed(
                dayName(meal.day, today),
                kind && kind !== "other" && kindNames[kind].toLowerCase(),
                mealSource(meal),
              )}
            </Text>
            <Text
              accessibilityRole="header"
              style={[
                onHeader.title,
                { fontSize: 24, lineHeight: 28, marginVertical: 4 },
              ]}
            >
              {name}
            </Text>
            {energy.value !== null && energy.known < energy.count && (
              <Text style={onHeader.note}>At least</Text>
            )}
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontFamily: font.heavy,
                fontSize: energy.value === null ? 22 : 42,
                lineHeight: energy.value === null ? 28 : 48,
                letterSpacing: energy.value === null ? 0 : -1.4,
                color: brand.white,
              }}
            >
              {energy.value === null
                ? "No calorie data"
                : amount("energy", energy.value)}
              {energy.value !== null && (
                <Text
                  style={{
                    fontFamily: font.bold,
                    fontSize: 15,
                    letterSpacing: 0,
                  }}
                >
                  {" "}
                  kcal
                </Text>
              )}
            </Text>
            {meal.memory && !!likelyEnergy(meal.items) && (
              <Text style={onHeader.note}>
                Likely {likelyEnergy(meal.items)}
              </Text>
            )}
            <Text style={onHeader.note}>
              {display(meal.items.reduce((sum, food) => sum + food.amount, 0))}{" "}
              g
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 8,
                rowGap: 4,
                marginTop: 8,
              }}
            >
              {!!meal.stall && <StallSign name={meal.stall} onGreen />}
              <Text
                style={[onHeader.text, { fontFamily: font.semi, fontSize: 14 }]}
              >
                {price(meal.purchase)}
              </Text>
            </View>
          </View>
        </View>
      </Header>
      <View style={s.body}>
        {large && !!meal.photo && (
          <BringIntoView when>
            <MarkedPhoto
              photo={meal.photo}
              description="Saved meal photo, enlarged"
              rows={meal.items.map((food, id) => ({
                food,
                id,
                ...labels?.[id],
              }))}
              focus={focus}
              inspect={inspect}
            />
          </BringIntoView>
        )}
        <Summary items={meal.items} headed />
        <View style={{ gap: 6 }}>
          <Handwritten size={28} aside="Tap a food to change it">
            What was in it
          </Handwritten>
          <FoodTable
            chosen={focus}
            change={edit}
            rows={meal.items.map((food, i) => ({
              food,
              note: labels?.[i]?.uncertain
                ? "A guess"
                : marked && !labels?.[i]?.point
                  ? "Not marked on the photo"
                  : undefined,
            }))}
          />
        </View>
        <Kind meal={meal} save={saveKind} />
        <View style={{ gap: 10 }}>
          {/* One food already names its meal. */}
          {!meal.caption?.trim() && meal.items.length > 1 && (
            <NameMeal save={saveName} busy={setNaming} />
          )}
          <Price meal={meal} save={savePrice} busy={setPricing} />
          <Action
            title="Save as favourite"
            kind="light"
            onPress={saveAsFavourite}
          />
        </View>
        <Disclosure title="Ingredient details">
          <Details items={meal.items} />
        </Disclosure>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete"
          onPress={remove}
          style={{ minHeight: 48, justifyContent: "center" }}
        >
          <Text style={[s.label, { color: color.red }]}>Delete this meal</Text>
        </Pressable>
        {!naming && !pricing && (
          <PinnedAction
            title="Log again"
            after="You check the portion and price before it is saved"
            onPress={copy}
          />
        )}
      </View>
    </>
  );
}
