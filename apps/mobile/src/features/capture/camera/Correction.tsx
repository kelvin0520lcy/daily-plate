import {
  scale,
  display,
  readDecimal,
  nutrients,
  type Food,
  listed,
} from "@diary/core";
import { inconsistent, pieceWeight } from "../estimation/measurement";
import { useState } from "react";
import { View, Text } from "react-native";
import { type Result } from "@diary/contracts";
import { Action, Field, styles as s } from "../../../ui/controls";
import { suggestions } from "../model";

export function Correction({
  result,
  personal,
  accept,
}: {
  result: Result;
  personal: Food[];
  accept: (foods: Food[]) => void;
}) {
  const original = () =>
    suggestions(result, personal).map((row) => ({
      ...row,
      grams: String(row.food.amount),
    }));
  const [rows, set] = useState(original);
  const [pieces, count] = useState<{ column: string; eaten: string } | null>(
    null,
  );
  const valid = (v: string) => readDecimal(v) > 0 && readDecimal(v) <= 10000;
  return (
    <>
      <Text style={s.heading}>Check the portions</Text>
      <Text style={s.note}>
        Estimates can be wrong. Change the food or nutrient values in the editor
        before confirming.
      </Text>
      {rows.map(({ food, note, grams }, i) => {
        const change = (value: string) =>
          set(rows.map((r, j) => (i === j ? { ...r, grams: value } : r)));
        const amount = pieces
          ? pieceWeight(food.basis, pieces.column, pieces.eaten)
          : undefined;
        const scaled =
          result.mode === "label" &&
          valid(grams) &&
          food.name.trim() &&
          food.name.trim().length <= 100 &&
          Object.keys(food.values).length
            ? scale({ ...food, amount: readDecimal(grams) }).scaled
            : undefined;
        return (
          <View key={i} style={s.card}>
            <Text style={s.kicker}>{note}</Text>
            {result.mode === "label" ? (
              <>
                <Field
                  title="Product name"
                  value={food.name}
                  change={(name) =>
                    set(rows.map((r) => ({ ...r, food: { ...r.food, name } })))
                  }
                />
                <Text style={s.text}>
                  {(
                    [
                      "carbs",
                      "fat",
                      "sodium",
                      "sugar",
                      "fibre",
                      "saturatedFat",
                    ] as const
                  )
                    .filter((k) => food.values[k] != null)
                    .map(
                      (k) =>
                        food.values[k] +
                        " " +
                        nutrients[k].unit +
                        " " +
                        nutrients[k].label.toLowerCase(),
                    )
                    .join(", ")}
                </Text>
                {inconsistent(food.values) && (
                  <Text accessibilityRole="alert" style={s.number}>
                    Check the label. The calories differ substantially from the
                    protein, carbs and fat. Check the serving column and correct
                    values in the editor.
                  </Text>
                )}
              </>
            ) : (
              <Text style={s.heading}>{food.name}</Text>
            )}
            <Text style={s.note}>
              {Object.keys(food.values).length
                ? listed(
                    food.values.energy != null && food.values.energy + " kcal",
                    food.values.protein != null &&
                      food.values.protein + " g protein",
                  ) +
                  " per " +
                  food.basis +
                  " g"
                : "No match. Add nutrients in the editor."}
            </Text>
            {result.mode === "label" &&
              (pieces ? (
                <>
                  <Text style={s.note}>
                    Use equal pieces. Check the number for the printed gram
                    amount, which may differ from the whole pack.
                  </Text>
                  <View style={s.row}>
                    <Field
                      numeric
                      title={"Pieces per " + food.basis + " g"}
                      value={pieces.column}
                      change={(column) => count({ ...pieces, column })}
                    />
                    <Field
                      numeric
                      title="Pieces eaten"
                      value={pieces.eaten}
                      change={(eaten) => count({ ...pieces, eaten })}
                    />
                  </View>
                  <View style={s.row}>
                    <Action
                      title="Apply pieces"
                      disabled={!amount}
                      onPress={() => {
                        if (amount) {
                          change(String(amount));
                          count(null);
                        }
                      }}
                    />
                    <Action
                      kind="light"
                      title="Cancel count"
                      onPress={() => count(null)}
                    />
                  </View>
                </>
              ) : (
                <Action
                  title="Count pieces"
                  kind="light"
                  onPress={() => count({ column: "", eaten: "" })}
                />
              ))}
            {scaled && !pieces && (
              <Text style={s.number}>
                {readDecimal(grams)} g eaten: {display(scaled.energy ?? null)}{" "}
                kcal, {display(scaled.protein ?? null)} g protein
              </Text>
            )}
            {!pieces && (
              <View style={s.row}>
                <Field
                  numeric
                  title="Eaten (g)"
                  label={"Portion " + (i + 1) + " grams"}
                  value={grams}
                  change={change}
                />
                <Action
                  kind="light"
                  title="Half"
                  label={"Half portion " + (i + 1)}
                  disabled={!valid(grams)}
                  onPress={() => change(String(readDecimal(grams) / 2))}
                />
                {rows.length > 1 && (
                  <Action
                    kind="light"
                    title="Remove"
                    onPress={() => set(rows.filter((_, j) => i !== j))}
                  />
                )}
              </View>
            )}
          </View>
        );
      })}
      <Action
        title="Undo changes"
        kind="light"
        onPress={() => {
          count(null);
          set(original());
        }}
      />
      <Action
        title="Use suggestions"
        disabled={
          !!pieces ||
          rows.some(
            (r) =>
              !valid(r.grams) ||
              !r.food.name.trim() ||
              r.food.name.trim().length > 100,
          )
        }
        onPress={() =>
          accept(rows.map((r) => ({ ...r.food, amount: readDecimal(r.grams) })))
        }
      />
    </>
  );
}
