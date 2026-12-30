import { massError, readDecimal, type Food } from "@diary/core";
import { useState } from "react";
import { Text, View } from "react-native";
import { Field, Action, styles as s } from "../../../ui/controls";

export function Transcribe({ accept }: { accept: (foods: Food[]) => void }) {
  const [name, setName] = useState(""),
    [basis, setBasis] = useState("100"),
    [amount, setAmount] = useState(""),
    [energy, setEnergy] = useState(""),
    [protein, setProtein] = useState("");
  const issue = massError(readDecimal(basis), {
    energy: energy.trim() ? readDecimal(energy) : undefined,
    protein: readDecimal(protein),
  });
  const valid =
    !issue &&
    name.trim() &&
    name.trim().length <= 100 &&
    readDecimal(basis) > 0 &&
    readDecimal(amount) > 0 &&
    (energy.trim() || protein.trim()) &&
    (!energy || readDecimal(energy) >= 0) &&
    (!protein || readDecimal(protein) >= 0);
  return (
    <View style={s.card}>
      <Text style={s.heading}>Read it yourself</Text>
      <Text style={s.note}>
        Enter energy, protein or both from the same column. You can add other
        nutrients in the editor.
      </Text>
      <View style={s.row}>
        <Field title="Food name" value={name} change={setName} />
      </View>
      <View style={s.row}>
        <Field
          numeric
          title="Label values are for (g)"
          value={basis}
          change={setBasis}
        />
        <Field numeric title="Portion (g)" value={amount} change={setAmount} />
      </View>
      <View style={s.row}>
        <Field
          numeric
          title="Energy (kcal)"
          value={energy}
          change={setEnergy}
        />
        <Field
          numeric
          title="Protein (g)"
          value={protein}
          change={setProtein}
        />
      </View>
      {issue && <Text style={s.note}>{issue}</Text>}
      <Action
        title="Add to draft"
        disabled={!valid}
        onPress={() =>
          accept([
            {
              name: name.trim(),
              basis: readDecimal(basis),
              amount: readDecimal(amount),
              values: {
                ...(energy ? { energy: readDecimal(energy) } : {}),
                ...(protein ? { protein: readDecimal(protein) } : {}),
              },
            },
          ])
        }
      />
    </View>
  );
}
