import {
  readDecimal,
  servings,
  price,
  readable,
  type Order,
  type Food,
} from "@diary/core";
import { Icon } from "../../ui/art";
import { Header, onHeader } from "../../ui/Header";
import { font } from "../../ui/theme";
import { Chosen, Favourites } from "./Favourites";
import { type Meal } from "../diary/model";
import { oneSpelling, shortName } from "../catalogue/model";
import { RecentMeals, distinctMeals } from "./RecentMeals";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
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
  const [chosen, choose] = useState<string>();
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
    const has = (all: string, words: string) =>
      words.split(/\s+/).every((word) => all.includes(word));
    return has(text, term) || has(oneSpelling(text), oneSpelling(term));
  }
  const entries = distinctMeals(recent).filter((m) =>
    matches(m.caption, m.stall, m.items),
  );
  const list = orders.filter((o) => matches(o.title, o.stall, o.foods));
  const at = Math.max(
    0,
    list.findIndex((o) => o.id === chosen),
  );
  const order = list[at];
  const newMeal = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Create saved meal"
      onPress={create}
      style={{ minHeight: 48, justifyContent: "center" }}
    >
      <Text style={[s.label, { fontFamily: font.bold, color: color.green }]}>
        New meal
      </Text>
    </Pressable>
  );
  return (
    <>
      <Header>
        <Text
          accessibilityRole="header"
          style={[onHeader.title, { marginTop: 8 }]}
        >
          Meals
        </Text>
        {(!!orders.length || !!recent.length || !!query) && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              marginTop: 10,
              paddingHorizontal: 14,
              borderRadius: 10,
              backgroundColor: color.paper,
            }}
          >
            <Icon name="Search" tint={color.muted} size={22} />
            <TextInput
              accessibilityLabel="Find a saved meal"
              placeholder="Dish, stall or ingredient"
              placeholderTextColor={color.muted}
              value={query}
              onChangeText={setQuery}
              maxLength={100}
              autoCorrect={false}
              style={{
                flex: 1,
                minHeight: 50,
                fontFamily: font.text,
                fontSize: 16,
                color: color.ink,
              }}
            />
          </View>
        )}
        {order && <Chosen order={order} again={() => repeat(order)} />}
      </Header>
      <View style={s.body}>
        {!list.length && !entries.length && (
          <Text style={s.text}>
            {query
              ? "No matches. Try the dish, stall or one ingredient."
              : "Save a meal or recipe here to log it again in a few taps."}
          </Text>
        )}
        {error && (
          <Text
            accessibilityRole="alert"
            style={[s.text, { color: color.red }]}
          >
            Couldn’t remove the saved meal. Reopen Meals and try again.
          </Text>
        )}
        {order &&
          (remove === order.id ? (
            // In place of the buttons, so the question opens where the finger is.
            <View style={[s.card, { gap: 12 }]}>
              <Text style={s.heading}>Remove {readable(order.title)}?</Text>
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
                      library.remove(order.id, order.version);
                      setOrders((old) =>
                        old.filter((item) => item.id !== order.id),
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
          ) : (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Action
                  kind="light"
                  title="Edit"
                  label="Edit saved meal"
                  onPress={() => edit(order)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Action
                  kind="light"
                  title="Remove"
                  onPress={() => setRemove(order.id)}
                />
              </View>
            </View>
          ))}
        {list.length > 1 && (
          <Favourites
            orders={list}
            chosen={order!.id}
            choose={(id) => {
              choose(id);
              setRemove(undefined);
            }}
          />
        )}
        {reuse && !!entries.length ? (
          <RecentMeals meals={entries} reuse={reuse} aside={newMeal} />
        ) : (
          newMeal
        )}
      </View>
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
