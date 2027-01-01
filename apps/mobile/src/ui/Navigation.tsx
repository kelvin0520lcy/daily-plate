import type { ReactNode } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { AddPictures, type AddWay } from "./AddPictures";
import { Icon } from "./art";
import { brand, color, font } from "./theme";
import { useReveal } from "./useReveal";

export type { AddWay };
export type Tab = "Diary" | "Saved" | "Week";
const tabNames = { Diary: "Today", Saved: "Meals", Week: "Progress" };
const bar = 72;
/** Room to leave under a page so the bar and its button never cover its end. */
export const barSpace = 104;

/** A fried egg that adds a meal. */
function AddButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add meal"
      accessibilityState={{ expanded: false }}
      onPress={onPress}
      style={({ pressed }) => ({
        position: "absolute",
        right: 14,
        bottom: 14,
        width: 80,
        height: 77,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}
    >
      <Svg width={80} height={77} viewBox="0 0 92 88" accessible={false}>
        <Path
          d="M14 34C18 14 38 6 54 10c18 2 34 14 32 34 2 20-12 40-32 42C32 92 8 80 6 60c-2-10 4-16 8-26z"
          fill="#0A1E16"
          opacity={0.14}
        />
        <Path
          d="M14 30C18 10 38 2 54 6c18 2 34 14 32 34 2 20-12 40-32 42C32 88 8 76 6 56c-2-10 4-16 8-26z"
          fill={color.float}
          stroke={color.line}
        />
        <Circle cx={46} cy={44} r={28} fill={brand.yolk} />
        <Path
          d="M46 32v24M34 44h24"
          stroke={brand.ink}
          strokeWidth={3.6}
          strokeLinecap="round"
        />
      </Svg>
    </Pressable>
  );
}

/** The ways to add a meal, over the page they were asked from. */
function AddSheet({
  title,
  close,
  add,
  children,
}: {
  title: string;
  close: () => void;
  add: (way: AddWay) => void;
  children?: ReactNode;
}) {
  const { height } = useWindowDimensions();
  const shown = useReveal(1);
  return (
    <View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, { justifyContent: "flex-end" }]}
    >
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        testID="behind-sheet"
        onPress={close}
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "rgba(6,24,18,0.62)" },
        ]}
      />
      <Animated.View
        style={{
          maxHeight: height * 0.9,
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          backgroundColor: color.paper,
          transform: [
            {
              translateY: shown.interpolate({
                inputRange: [0, 1],
                outputRange: [60, 0],
              }),
            },
          ],
        }}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={{
            width: "100%",
            maxWidth: 640,
            alignSelf: "center",
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: 22,
            gap: 10,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginRight: -10,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                flex: 1,
                fontFamily: font.heavy,
                fontSize: 25,
                lineHeight: 31,
                letterSpacing: -0.4,
                color: color.ink,
              }}
            >
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              style={{
                width: 48,
                height: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="Close" size={24} />
            </Pressable>
          </View>
          <AddPictures add={add} />
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/** The three tabs, and the button that opens the ways to add a meal. */
export function Navigation({
  active,
  select,
  open,
  toggle,
  title = "Add a meal",
  add,
  children,
}: {
  active: Tab;
  select: (tab: Tab) => void;
  open: boolean;
  toggle: (open: boolean) => void;
  /** Over the ways to add, such as "Add lunch". */
  title?: string;
  add: (way: AddWay) => void;
  /** Under the ways to add, such as a favourite to log again. */
  children?: ReactNode;
}) {
  const narrow = useWindowDimensions().width < 350;
  return (
    <>
      <View
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? "no-hide-descendants" : "auto"}
        pointerEvents={open ? "none" : "box-none"}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
      >
        <View
          style={{
            minHeight: bar,
            borderTopWidth: 1,
            borderColor: color.line,
            backgroundColor: color.paper,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 640,
              alignSelf: "center",
              flexDirection: "row",
              justifyContent: "space-between",
              paddingTop: 8,
              paddingLeft: 8,
              paddingRight: 104,
            }}
          >
            {(["Diary", "Saved", "Week"] as const).map((tab) => {
              const on = active === tab;
              return (
                <Pressable
                  key={tab}
                  testID={"tab-" + tabNames[tab].toLowerCase()}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tabNames[tab]}
                  onPress={() => select(tab)}
                  style={{ minHeight: 52, paddingHorizontal: 10 }}
                >
                  <View
                    style={{
                      flex: 1,
                      justifyContent: "center",
                      borderBottomWidth: 4,
                      borderColor: on ? brand.yolk : "transparent",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      // A narrow bar has no room left beside the button.
                      maxFontSizeMultiplier={narrow ? 1 : 1.15}
                      style={{
                        fontFamily: font.bold,
                        fontSize: 15,
                        color: on ? color.ink : color.muted,
                      }}
                    >
                      {tabNames[tab]}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <AddButton onPress={() => toggle(true)} />
      </View>
      {open && (
        <AddSheet title={title} close={() => toggle(false)} add={add}>
          {children}
        </AddSheet>
      )}
    </>
  );
}

export function Arrows({
  name,
  previous,
  next,
  tint = color.ink,
  fill = "transparent",
}: {
  name: string;
  previous: () => void;
  next?: () => void;
  tint?: string;
  fill?: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 0 }}>
      {(["Back", "Next"] as const).map((dir, i) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={(i ? "Next " : "Previous ") + name}
          accessibilityState={{ disabled: !!i && !next }}
          disabled={!!i && !next}
          key={dir}
          onPress={i ? next : previous}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: fill,
            alignItems: "center",
            justifyContent: "center",
            opacity: i && !next ? 0.4 : pressed ? 0.6 : 1,
          })}
        >
          <Icon name={dir} tint={tint} size={24} />
        </Pressable>
      ))}
    </View>
  );
}
