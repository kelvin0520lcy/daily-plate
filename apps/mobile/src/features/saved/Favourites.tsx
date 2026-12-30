import { useEffect, useRef } from "react";
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { type Order, readable, scale, servings, totals } from "@diary/core";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import { Donut } from "../../ui/Macros";
import { useGlide } from "../../ui/useGlide";

const height = 208;
const narrow = 64;
const gap = 8;

function Tile({
  order,
  on,
  wide,
  onPress,
}: {
  order: Order;
  on: boolean;
  wide: number;
  onPress: () => void;
}) {
  const width = useGlide(on ? wide : order.photo ? narrow : narrow + 26, 260);
  const title = readable(order.title);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: on }}
      onPress={onPress}
    >
      <Animated.View
        style={{
          width,
          height,
          borderRadius: 30,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: color.soft,
        }}
      >
        {order.photo ? (
          <Image
            accessible={false}
            source={{ uri: "data:image/jpeg;base64," + order.photo }}
            // Wider than a closed tile, so opening one uncovers the photo.
            style={{ position: "absolute", width: wide, height }}
          />
        ) : on ? (
          <Donut values={totals(servings(order).map(scale))} size={148}>
            <Icon name="Saved" tint={color.muted} size={40} />
          </Donut>
        ) : (
          <Text
            numberOfLines={5}
            style={[s.note, { padding: 8, textAlign: "center", fontSize: 13 }]}
          >
            {title}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

/** Saved meals side by side. The chosen one opens up. */
export function Favourites({
  orders,
  chosen,
  choose,
}: {
  orders: Order[];
  chosen: string;
  choose: (id: string) => void;
}) {
  const window = useWindowDimensions();
  const wide = Math.min(
    320,
    Math.min(640, window.width) - 40 - 2 * (narrow + gap),
  );
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const at = orders.findIndex((o) => o.id === chosen);
  const before = orders
    .slice(0, at)
    .reduce((sum, o) => sum + gap + (o.photo ? narrow : narrow + 26), 0);
  useEffect(() => {
    // Leaves a little of the previous photo in view, as a way back.
    list.current?.scrollTo({ x: Math.max(0, before - 40), animated: true });
  }, [before]);
  return (
    <ScrollView
      ref={list}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -20 }}
      contentContainerStyle={{ gap, paddingHorizontal: 20 }}
      keyboardShouldPersistTaps="handled"
    >
      {orders.map((o) => (
        <Tile
          key={o.id}
          order={o}
          on={o.id === chosen}
          wide={wide}
          onPress={() => choose(o.id)}
        />
      ))}
      <View style={{ width: 1 }} />
    </ScrollView>
  );
}
