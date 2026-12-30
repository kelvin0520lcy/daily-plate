import { Text, View } from "react-native";
import { Disclosure } from "../../../ui/Disclosure";
import { Action, styles as s } from "../../../ui/controls";
import { friedCuts } from "../../catalogue/model";
import type { satayOffer } from "../estimation/satay";

// Suggested weights. Each one changes the draft only after a tap.

export function SatayOffer({
  offer,
  accept,
}: {
  offer: NonNullable<ReturnType<typeof satayOffer>>;
  accept: () => void;
}) {
  return (
    <>
      <Text style={s.note}>
        Chicken satay? Check the count. MyFCD estimates 15 g per stick. Check
        sauce and rice separately.
      </Text>
      <Action
        kind="light"
        title={
          offer.count +
          " chicken " +
          (offer.count === 1 ? "stick" : "sticks") +
          " · " +
          offer.food.amount +
          " g"
        }
        onPress={accept}
      />
    </>
  );
}

export function PackOffer({
  grams,
  accept,
}: {
  grams: number;
  accept: () => void;
}) {
  return (
    <>
      <Text style={s.note}>
        Check the wrapper first. Use this only if you ate the entire pack.
      </Text>
      <Action
        kind="light"
        title={"Use pack weight · " + grams + " g"}
        onPress={accept}
      />
    </>
  );
}

export function SavedPortionOffer({
  amounts,
  exactOrder,
  accept,
}: {
  amounts: number[];
  exactOrder: boolean;
  accept: () => void;
}) {
  return (
    <>
      <Text style={s.note}>
        {exactOrder
          ? "Same order as your saved meal? Reuse its ingredient weights and keep today's nutrition estimates."
          : "Similar portions in recent photo meals. Use their typical weights only if this serving looks the same."}
      </Text>
      <Action
        title={
          (exactOrder ? "Use saved portions · " : "Use usual portions · ") +
          Math.round(amounts.reduce((a, b) => a + b, 0)) +
          " g"
        }
        kind="light"
        onPress={accept}
      />
    </>
  );
}

export function FriedChickenCuts({
  choose,
}: {
  choose: (grams: number) => void;
}) {
  return (
    <Disclosure title="One piece of fried chicken?">
      <Text style={s.note}>
        Edible weight without bone, from the Indonesian photo atlas. Nutrition
        per gram stays the same.
      </Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {friedCuts.map(([cut, grams]) => (
          <Action
            key={cut}
            title={cut + " · " + grams + " g"}
            kind="light"
            onPress={() => choose(grams)}
          />
        ))}
      </View>
    </Disclosure>
  );
}
