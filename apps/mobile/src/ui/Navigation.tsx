import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Icon, type IconName } from "./art";
import { brand, color, font } from "./theme";
import { useGlide } from "./useGlide";

export type Tab = "Diary" | "Saved" | "Week";
const tabNames = { Diary: "Today", Saved: "Meals", Week: "Progress" };
export type AddWay = "photo" | "packaged" | "type";
export const addWays: { way: AddWay; title: string; icon: IconName }[] = [
  { way: "photo", title: "Take a photo", icon: "Camera" },
  { way: "packaged", title: "Add packaged food", icon: "Barcode" },
  { way: "type", title: "Type it in", icon: "Pen" },
];
/** Room to leave under a page so the floating bar never covers its end. */
export const barSpace = 104;

const floating = {
  shadowColor: "#0C3B2E",
  shadowOpacity: 0.18,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 },
  elevation: 8,
} as const;

function Way({
  title,
  icon,
  order,
  open,
  first,
  onPress,
}: {
  title: string;
  icon: IconName;
  order: number;
  open: boolean;
  first: boolean;
  onPress: () => void;
}) {
  // The choice nearest the thumb arrives first.
  const shown = useGlide(open ? 1 : 0, 170 + order * 50, true);
  return (
    <Animated.View
      style={{
        opacity: shown,
        transform: [
          {
            translateY: shown.interpolate({
              inputRange: [0, 1],
              outputRange: [34, 0],
            }),
          },
          {
            scale: shown.interpolate({
              inputRange: [0, 1],
              outputRange: [0.85, 1],
            }),
          },
        ],
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 60,
          borderRadius: 30,
          paddingLeft: 8,
          paddingRight: 24,
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          backgroundColor: pressed ? color.pressed : color.float,
        })}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: first ? brand.yolk : color.soft,
          }}
        >
          <Icon name={icon} tint={first ? brand.ink : color.green} />
        </View>
        <Text
          style={{
            fontFamily: font.bold,
            fontSize: 16,
            color: color.ink,
            flexShrink: 1,
          }}
        >
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/** The floating tabs, and an Add button that opens into three choices. */
export function Navigation({
  active,
  select,
  open,
  toggle,
  add,
}: {
  active: Tab;
  select: (tab: Tab) => void;
  open: boolean;
  toggle: (open: boolean) => void;
  add: (way: AddWay) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const tight = width < 350 * Math.max(1, fontScale);
  const wide = tight ? 64 : 66 + 36 * Math.min(1.3, fontScale);
  const turned = useGlide(open ? 1 : 0, 240);
  const between = (from: number | string, to: number | string) =>
    turned.interpolate({
      inputRange: [0, 1],
      outputRange: [from, to] as number[],
    });
  return (
    <>
      {open && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close the menu"
          onPress={() => toggle(false)}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(6,22,16,0.6)" },
          ]}
        />
      )}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 16,
          paddingBottom: 14,
          gap: 16,
          alignItems: "center",
        }}
      >
        <View
          pointerEvents={open ? "box-none" : "none"}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "yes" : "no-hide-descendants"}
          style={{
            width: "100%",
            maxWidth: 608,
            alignItems: "flex-end",
            gap: 10,
          }}
        >
          {addWays.map(({ way, title, icon }, i) => (
            <Way
              key={way}
              title={title}
              icon={icon}
              first={!i}
              order={addWays.length - 1 - i}
              open={open}
              onPress={() => add(way)}
            />
          ))}
        </View>
        <View
          style={{
            width: "100%",
            maxWidth: 608,
            flexDirection: "row",
            gap: 8,
          }}
        >
          <View
            accessibilityElementsHidden={open}
            importantForAccessibility={open ? "no-hide-descendants" : "auto"}
            pointerEvents={open ? "none" : "auto"}
            style={[
              {
                flex: 1,
                flexDirection: "row",
                padding: 6,
                minHeight: 64,
                borderRadius: 32,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: color.line,
                backgroundColor: color.paper,
              },
              floating,
            ]}
          >
            {(["Diary", "Saved", "Week"] as const).map((tab) => {
              const on = active === tab;
              const tint = on ? color.green : color.muted;
              return (
                <Pressable
                  key={tab}
                  testID={"tab-" + tabNames[tab].toLowerCase()}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tabNames[tab]}
                  onPress={() => select(tab)}
                  // The bar itself stays solid over the page.
                  style={{ flex: 1, opacity: open ? 0.35 : 1 }}
                >
                  <View
                    // Android can lose the rounding when only the colour changes.
                    key={on ? "on" : "off"}
                    style={{
                      flex: 1,
                      minHeight: 52,
                      borderRadius: 26,
                      paddingHorizontal: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 1,
                      backgroundColor: on ? color.soft : "transparent",
                    }}
                  >
                    <Icon name={tab} tint={tint} size={22} />
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      maxFontSizeMultiplier={1.12}
                      style={{
                        fontFamily: on ? font.bold : font.text,
                        fontSize: 13,
                        color: tint,
                      }}
                    >
                      {tabNames[tab]}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Animated.View
            style={[
              {
                width: between(wide, 64),
                minHeight: 64,
                borderRadius: between(24, 32),
                backgroundColor: open ? brand.yolk : color.green,
              },
              floating,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={open ? "Close" : "Add meal"}
              accessibilityState={{ expanded: open }}
              onPress={() => toggle(!open)}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                overflow: "hidden",
              }}
            >
              <Animated.View
                style={{
                  transform: [{ rotate: between("0deg", "45deg") as never }],
                }}
              >
                <Icon
                  name="Add"
                  size={26}
                  weight={2.3}
                  tint={open ? brand.ink : color.paper}
                />
              </Animated.View>
              {!tight && !open && (
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontFamily: font.bold,
                    fontSize: 16,
                    color: color.paper,
                  }}
                >
                  Add
                </Text>
              )}
            </Pressable>
          </Animated.View>
        </View>
      </View>
    </>
  );
}

export function Arrows({
  name,
  previous,
  next,
  tint = color.ink,
  fill = color.soft,
}: {
  name: string;
  previous: () => void;
  next?: () => void;
  tint?: string;
  fill?: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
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
          <Icon name={dir} tint={tint} size={22} />
        </Pressable>
      ))}
    </View>
  );
}
