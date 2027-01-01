import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  amount,
  dayInSentence,
  display,
  listed,
  localDay,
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
import { onHeader } from "../../ui/Header";
import { LogAgain } from "../../ui/LogAgain";
import { brand, color, font } from "../../ui/theme";
import { mealSource, shortName } from "../catalogue/model";

/** The favourite on show, on the green top of Meals. */
export function Chosen({ order, again }: { order: Order; again: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const { energy, protein } = totals(servings(order).map(scale));
  const title = readable(order.title);
  const foods = order.foods.map(shortName).join(", ");
  const grams = order.yieldGrams
    ? "recipe, " + order.portion + " g portion"
    : display(order.foods.reduce((sum, food) => sum + food.amount, 0)) + " g";
  const number =
    energy.value === null
      ? "No calorie data"
      : (energy.known < energy.count ? "At least " : "") +
        amount("energy", energy.value) +
        " kcal";
  const stacked = width < 300 * fontScale;
  return (
    <View
      style={{
        flexDirection: stacked ? "column" : "row",
        alignItems: stacked ? "flex-start" : "center",
        gap: stacked ? 12 : 16,
        marginTop: 20,
        paddingLeft: 4,
      }}
    >
      <FoodPicture photo={order.photo} name={title} size={112} />
      <View style={stacked ? { width: "100%", gap: 3 } : { flex: 1, gap: 3 }}>
        <Text style={[onHeader.note, { fontSize: 13, lineHeight: 18 }]}>
          {listed("My favourite", grams)}
        </Text>
        <Text style={[onHeader.title, { fontSize: 22, lineHeight: 26 }]}>
          {title}
        </Text>
        <Text style={[onHeader.text, { fontSize: 14, lineHeight: 20 }]}>
          <Text style={{ fontFamily: font.bold }}>{number}</Text>
          {", " +
            listed(
              protein.value !== null &&
                (protein.known < protein.count ? "at least " : "") +
                  display(protein.value) +
                  " g protein",
              order.stall,
              mealSource({ ...order, items: order.foods }),
              price(order.purchase) +
                (order.purchase?.kind === "paid"
                  ? " " +
                    dayInSentence(order.purchase.date, localDay(new Date()))
                  : ""),
            )}
        </Text>
        {foods.toLowerCase() !== title.toLowerCase() && (
          <Text numberOfLines={2} style={[onHeader.note, { fontSize: 13 }]}>
            {foods}
          </Text>
        )}
        <View style={{ marginTop: 8 }}>
          <LogAgain bright name={title} onPress={again} />
        </View>
      </View>
    </View>
  );
}

/** Every favourite side by side. A tap puts one on the green top. */
export function Favourites({
  orders,
  chosen,
  choose,
}: {
  orders: Order[];
  chosen: string;
  choose: (id: string) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Handwritten aside={orders.length + " favourites"}>
        My favourites
      </Handwritten>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        {orders.map((o) => {
          const on = o.id === chosen;
          const title = readable(o.title);
          return (
            <Pressable
              key={o.id}
              accessibilityRole="button"
              accessibilityLabel={title}
              accessibilityState={{ selected: on }}
              onPress={() => choose(o.id)}
              style={({ pressed }) => ({
                width: 104,
                paddingTop: 10,
                paddingBottom: 6,
                alignItems: "center",
                gap: 6,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View style={{ height: 76, justifyContent: "center" }}>
                <FoodPicture photo={o.photo} name={title} size={66} />
              </View>
              <View
                style={{
                  borderBottomWidth: 3,
                  borderColor: on ? brand.yolk : "transparent",
                }}
              >
                <Text
                  numberOfLines={3}
                  style={[
                    s.label,
                    {
                      fontSize: 14,
                      lineHeight: 18,
                      textAlign: "center",
                      fontFamily: on ? font.bold : font.text,
                      color: color.ink,
                    },
                  ]}
                >
                  {title}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
