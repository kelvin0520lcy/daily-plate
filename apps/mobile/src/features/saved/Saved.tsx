import {
  readDecimal,
  servings,
  price,
  totals,
  scale,
  amount,
  dayInSentence,
  display,
  listed,
  readable,
  localDay,
  type Order,
  type Food,
} from "@diary/core";
import { MealPhoto } from "../../ui/MealPhoto";
import { type Meal } from "../diary/model";
import { shortName } from "../catalogue/model";
import { RecentMeals, distinctMeals } from "./RecentMeals";
import { useState } from "react";
import { Text, View, Pressable } from "react-native";
import { type Library } from "../../book";
import { Action, Field, color, styles as s } from "../../ui/controls";

export function Saved({
  recent = [],
  reuse,
  library,
  repeat,
  create,
  edit,
}: {
  recent?: Meal[];
  reuse?: (meal: Meal) => void;
  library: Library;
  repeat: (order: Order) => void;
  create: () => void;
  edit: (o: Order) => void;
}) {
  const [query, setQuery] = useState("");
  const [remove, setRemove] = useState<string>();
  const [error, setError] = useState(false);
  const [orders, setOrders] = useState(() => library.list());
  const term = query.trim().toLowerCase();
  function matches(
    title: string | undefined,
    stall: string | undefined,
    items: Food[],
  ) {
    const text = [title, stall, ...items.flatMap((f) => [f.name, shortName(f)])]
      .join(" ")
      .toLowerCase();
    return term.split(/\s+/).every((word) => text.includes(word));
  }
  const entries = distinctMeals(recent).filter((m) =>
    matches(m.caption, m.stall, m.items),
  );
  const list = orders.filter((o) => matches(o.title, o.stall, o.foods));
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.title}>Meals</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create saved meal"
          onPress={create}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: "center",
            paddingHorizontal: 18,
            borderRadius: 24,
            backgroundColor: color.green,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text style={[s.label, { color: color.paper }]}>New meal</Text>
        </Pressable>
      </View>
      {(!!orders.length || !!recent.length || !!query) && (
        <View style={s.row}>
          <Field
            title="Find a saved meal"
            placeholder="Order, stall or ingredient"
            value={query}
            change={setQuery}
          />
        </View>
      )}
      {reuse && !!entries.length && (
        <RecentMeals meals={entries} reuse={reuse} />
      )}
      {!list.length && !entries.length && (
        <Text style={s.note}>
          {query
            ? "No matches. Try the dish, stall or one ingredient."
            : "Save a meal or recipe here to log it again in a few taps."}
        </Text>
      )}
      {error && (
        <Text accessibilityRole="alert" style={{ color: color.red }}>
          Couldn’t remove the saved meal. Reopen Meals and try again.
        </Text>
      )}
      {!!list.length && (
        <Text style={s.kicker}>
          {list.length === 1 ? "1 favourite" : list.length + " favourites"}
        </Text>
      )}
      {list.map((o) => {
        const n = totals(servings(o).map(scale));
        // In place of the card, so the question opens where the finger is.
        if (remove === o.id)
          return (
            <View key={o.id} style={[s.card, { borderRadius: 20, gap: 12 }]}>
              <Text style={s.heading}>Remove {readable(o.title)}?</Text>
              <Text style={s.text}>
                This removes all its saved versions. Logged meals stay in your
                diary.
              </Text>
              <View style={s.row}>
                <Action
                  title="Remove saved meal"
                  kind="danger"
                  onPress={() => {
                    try {
                      library.remove(o.id, o.version);
                      setOrders((old) =>
                        old.filter((item) => item.id !== o.id),
                      );
                      setError(false);
                      setRemove(undefined);
                    } catch {
                      setError(true);
                    }
                  }}
                />
                <Action
                  kind="light"
                  title="Keep"
                  onPress={() => setRemove(undefined)}
                />
              </View>
            </View>
          );
        return (
          <View
            key={o.id}
            style={[
              s.card,
              {
                borderRadius: 20,
                gap: 12,
                padding: 14,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Repeat " + readable(o.title)}
              onPress={() => repeat(o)}
              style={[s.row, { alignItems: "flex-start" }]}
            >
              <MealPhoto photo={o.photo} size={86} placeholder />
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={s.heading}>{readable(o.title)}</Text>
                <Text style={s.note}>
                  {o.yieldGrams
                    ? "Recipe, " + o.portion + " g portion"
                    : listed(
                        o.stall,
                        display(
                          o.foods.reduce((sum, food) => sum + food.amount, 0),
                        ) + " g",
                      )}
                </Text>
                {(o.foods.length !== 1 ||
                  shortName(o.foods[0]!).toLowerCase() !==
                    readable(o.title).toLowerCase()) && (
                  <Text style={s.note}>
                    {o.foods.map(shortName).join(", ")}
                  </Text>
                )}
                <Text style={[s.number, { color: color.green }]}>
                  {amount("energy", n.energy.value)} kcal,{" "}
                  {display(n.protein.value)} g protein
                </Text>
                <Text style={s.note}>
                  {price(o.purchase)}
                  {o.purchase?.kind === "paid"
                    ? ", paid " +
                      dayInSentence(o.purchase.date, localDay(new Date()))
                    : ""}
                </Text>
              </View>
            </Pressable>
            <View
              style={[
                s.row,
                {
                  justifyContent: "space-between",
                  borderTopWidth: 1,
                  borderColor: color.line,
                  paddingTop: 9,
                },
              ]}
            >
              <Action
                title="Log this meal"
                label={"Log " + readable(o.title)}
                onPress={() => repeat(o)}
              />
              <Action
                kind="light"
                title="Edit"
                label="Edit saved meal"
                onPress={() => edit(o)}
              />
              <Pressable
                accessibilityRole="button"
                style={{
                  minHeight: 48,
                  justifyContent: "center",
                  paddingHorizontal: 10,
                }}
                onPress={() => setRemove(o.id)}
              >
                <Text style={{ color: color.red }}>Remove</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </>
  );
}

export function SaveOrder({
  base,
  replace,
  save,
}: {
  base: Order;
  replace: boolean;
  save: (order: Order) => void;
}) {
  const [title, setTitle] = useState(readable(base.title));
  const [advanced, toggle] = useState(!!base.yieldGrams);
  const [batch, setBatch] = useState(!!base.yieldGrams);
  const [yieldText, setYield] = useState(String(base.yieldGrams ?? ""));
  const [portion, setPortion] = useState(String(base.portion ?? ""));
  const [error, setError] = useState("");
  function submit() {
    try {
      if (!title.trim()) throw Error();
      const order = {
        ...base,
        title: title.trim(),
        yieldGrams: batch ? readDecimal(yieldText) : undefined,
        portion: batch ? readDecimal(portion) : undefined,
      };
      servings(order);
      save(order);
    } catch {
      setError(
        "Check the name, nutrient values and positive gram amounts. Recipes need a nutrient known for every ingredient.",
      );
    }
  }
  return (
    <>
      <Text style={s.title}>
        {replace ? "Replace saved meal?" : "Save this meal"}
      </Text>
      <Text style={s.note}>
        {replace
          ? "This creates a new saved version. Earlier diary entries stay the same."
          : "Keep these portions for next time. Saving here doesn’t log a meal."}
      </Text>
      <View style={s.row}>
        <Field
          title="Name"
          label="Order name"
          value={title}
          change={setTitle}
          placeholder="e.g. Morning toast"
        />
      </View>
      {!base.foods.some((f) => f.batch) && !advanced && (
        <Action
          title="Recipe options"
          kind="light"
          onPress={() => toggle(true)}
        />
      )}
      {advanced && !base.foods.some((f) => f.batch) && (
        <View style={s.row}>
          <Action
            kind={batch ? "light" : "primary"}
            title="Combination"
            onPress={() => setBatch(false)}
          />
          <Action
            kind={batch ? "primary" : "light"}
            title="Recipe"
            onPress={() => setBatch(true)}
          />
        </View>
      )}
      {batch && (
        <>
          <Text style={s.note}>
            Enter the finished weight of the whole batch and the portion you
            eat. The price is per portion. Only nutrients known for every
            ingredient are included.
          </Text>
          <View style={s.row}>
            <Field
              numeric
              title="Cooked batch (g)"
              value={yieldText}
              change={setYield}
            />
            <Field
              numeric
              title="Portion (g)"
              value={portion}
              change={setPortion}
            />
          </View>
        </>
      )}
      {base.foods.map((food: Food, i) => (
        <Text style={s.text} key={i}>
          {readable(food.name)}, {food.amount} g
        </Text>
      ))}
      <Text style={s.number}>{price(base.purchase)}</Text>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: color.red }}>
          {error}
        </Text>
      )}
      <Action
        title={replace ? "Confirm replacement" : "Save to library"}
        onPress={submit}
      />
    </>
  );
}
