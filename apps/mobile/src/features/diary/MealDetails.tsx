import { Text, View } from "react-native";
import { dayName, readable } from "@diary/core";
import { Disclosure } from "../../ui/Disclosure";
import { Action, styles as s } from "../../ui/controls";
import { PhotoReview } from "../capture";
import { trustedLabels, type Meal } from "./model";
import { Bill, Details, Summary } from "./Summary";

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
  return (
    <>
      <Text style={s.title}>Meal details</Text>
      <Text style={s.note}>{dayName(meal.day, today)}</Text>
      {meal.photo ? (
        <PhotoReview
          photo={meal.photo}
          rows={meal.items.map((food, id) => ({
            food,
            id,
            ...labels?.[id],
          }))}
        >
          <Text style={s.heading}>
            {readable(meal.caption || "Saved meal")}
          </Text>
          <Text style={s.note}>
            {meal.items.length === 1
              ? "1 ingredient"
              : meal.items.length + " ingredients"}
          </Text>
        </PhotoReview>
      ) : null}
      <Summary items={meal.items} />
      <Bill {...meal} />
      {meal.photo ? (
        <Disclosure title="Ingredient details">
          <Details items={meal.items} />
        </Disclosure>
      ) : (
        <Details items={meal.items} />
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Action title="Edit" onPress={edit} />
        </View>
        <View style={{ flex: 1 }}>
          <Action title="Copy" kind="light" onPress={copy} />
        </View>
      </View>
      <Action
        title="Save as favourite"
        kind="light"
        onPress={saveAsFavourite}
      />
      <Action title="Delete" kind="danger" onPress={remove} />
    </>
  );
}
