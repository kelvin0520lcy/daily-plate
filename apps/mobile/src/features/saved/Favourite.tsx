import { Text, useWindowDimensions, View } from "react-native";
import {
  amount,
  display,
  listed,
  type Order,
  price,
  readable,
  scale,
  servings,
  totals,
} from "@diary/core";
import { styles as s } from "../../ui/controls";
import { FoodPicture } from "../../ui/FoodPicture";
import { Handwritten } from "../../ui/Handwritten";
import { LogAgain } from "../../ui/LogAgain";
import { color, font } from "../../ui/theme";

/** The newest favourite, one tap away while adding a meal. */
export function Favourite({
  order,
  again,
}: {
  order: Order;
  again: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const items = servings(order).map(scale);
  const { value } = totals(items).energy;
  const title = readable(order.title);
  const stacked = width < 300 * fontScale;
  return (
    <View style={{ gap: 12, marginTop: 8 }}>
      <Handwritten>My favourite</Handwritten>
      <View
        style={{
          flexDirection: stacked ? "column" : "row",
          alignItems: stacked ? "stretch" : "center",
          gap: 12,
        }}
      >
        <FoodPicture photo={order.photo} name={title} size={58} />
        <View style={{ flex: stacked ? undefined : 1, gap: 2 }}>
          <Text
            style={{
              fontFamily: font.display,
              fontSize: 17,
              lineHeight: 21,
              color: color.ink,
            }}
          >
            {title}
          </Text>
          <Text style={[s.note, { fontSize: 13, lineHeight: 18 }]}>
            {listed(
              value !== null && amount("energy", value) + " kcal",
              display(items.reduce((sum, food) => sum + food.amount, 0)) + " g",
              price(order.purchase),
            )}
          </Text>
        </View>
        <View style={{ minWidth: 100 }}>
          <LogAgain name={title} onPress={again} />
        </View>
      </View>
    </View>
  );
}
