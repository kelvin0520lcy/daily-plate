import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, Text } from "react-native";
import { styles as s } from "./controls";
import { brand } from "./theme";

export type Notice = {
  id: string;
  text: string;
  action?: { title: string; run: () => void };
};

export function Toast({
  notice,
  dismiss,
}: {
  notice: Notice;
  dismiss: () => void;
}) {
  const [opacity] = useState(() => new Animated.Value(0));
  const { text, action } = notice;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(text);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 160,
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(dismiss, action ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [action, dismiss, opacity, text]);
  return (
    <Animated.View
      style={{
        opacity,
        marginHorizontal: 14,
        marginBottom: 8,
        paddingLeft: 20,
        minHeight: 52,
        borderRadius: 26,
        backgroundColor: brand.green,
        // The top of Today has the same green.
        borderWidth: 1,
        borderColor: brand.soft,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Text style={[s.text, { color: brand.white, flex: 1 }]}>{text}</Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.title}
          onPress={action.run}
          style={{
            minHeight: 52,
            paddingHorizontal: 18,
            justifyContent: "center",
          }}
        >
          <Text style={[s.number, { color: brand.yolk }]}>{action.title}</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}
