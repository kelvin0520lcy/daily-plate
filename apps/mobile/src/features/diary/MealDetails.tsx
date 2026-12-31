import { Text, View } from "react-native";
import { dayName, listed, price, readable } from "@diary/core";
import { Disclosure } from "../../ui/Disclosure";
import { Action, styles as s } from "../../ui/controls";
import { PhotoReview } from "../capture";
import { mealTitle } from "../catalogue/model";
import { trustedLabels, type Meal } from "./model";
import { Details, FoodBars, Summary } from "./Summary";

export function MealDetails({
  meal,
  today,
  saveAsFavourite,
  edit,
  copy,
  remove,
}: {
  meal: Meal;
  today: string;
  saveAsFavourite: () => void;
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
        {listed(dayName(meal.day, today), meal.stall, price(meal.purchase))}
      </Text>
    </View>
  );
  return (
    <>
      {!meal.photo && heading}
      {!meal.photo && <Summary items={meal.items} />}
      {meal.photo ? (
        <PhotoReview
          photo={meal.photo}
          rows={meal.items.map((food, id) => ({ food, id, ...labels?.[id] }))}
          summary={<Summary items={meal.items} />}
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
