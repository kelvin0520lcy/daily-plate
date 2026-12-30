import { Text } from "react-native";
import { Disclosure } from "../../ui/Disclosure";
import { Action, styles as s } from "../../ui/controls";
import { PhotoReview } from "../capture";
import type { Meal } from "./model";
import { Bill, Details, Summary } from "./Summary";

export function MealDetails({
  meal,
  saveAsFavourite,
  edit,
  copy,
  remove,
}: {
  meal: Meal;
  saveAsFavourite: () => void;
  edit: () => void;
  copy: () => void;
  remove: () => void;
}) {
  return (
    <>
      <Text style={s.title}>Meal details</Text>
      <Text style={s.note}>{meal.day}</Text>
      {meal.photo ? (
        <PhotoReview
          saved
          photo={meal.photo}
          rows={meal.items.map((food, id) => ({
            food,
            id,
            uncertain: meal.labels?.[id]?.uncertain,
          }))}
        >
          <Text style={s.heading}>{meal.caption || "Saved meal"}</Text>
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
      <Action
        title="Save as favourite"
        kind="light"
        onPress={saveAsFavourite}
      />
      <Action title="Edit" onPress={edit} />
      <Action title="Copy" kind="light" onPress={copy} />
      <Action title="Delete" kind="danger" onPress={remove} />
    </>
  );
}
