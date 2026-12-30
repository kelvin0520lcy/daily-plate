import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  amount,
  display,
  listed,
  readDecimal,
  scale,
  type Food,
} from "@diary/core";
import { type IconName, Icon } from "../../../ui/art";
import { color, styles as s } from "../../../ui/controls";
import { brand, font } from "../../../ui/theme";
import { useGlide } from "../../../ui/useGlide";
import { shortName } from "../../catalogue/model";
import { FoodDetail } from "./FoodEditor";
import { GramRuler } from "./GramRuler";
import type { Row } from "./IngredientTable";
import { brief } from "./labels";
import { rulerSteps } from "./ruler";

const tile = 68;
const open = 244;
/** The whole photo at this size, so that a tile shows a fifth of it. */
const crop = tile * 4.6;

function numbers(food: Food) {
  if (!(food.amount > 0) || !Object.keys(food.values).length)
    return food.amount > 0 ? "No nutrition data" : "Check the weight";
  const { energy, protein } = scale(food).scaled;
  return listed(
    energy !== undefined && amount("energy", energy) + " kcal",
    protein !== undefined && display(protein) + " g protein",
  );
}

function Tile({
  photo,
  row,
  number,
  on,
  onPress,
}: {
  photo: string;
  row: Row;
  number: number;
  on: boolean;
  onPress: () => void;
}) {
  const width = useGlide(on ? open : tile, 240);
  const name = shortName(row.food);
  const edge = (percent: number) =>
    -Math.min(crop - tile, Math.max(0, (percent / 100) * crop - tile / 2));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Select " + name}
      accessibilityState={{ selected: on }}
      onPress={onPress}
    >
      <Animated.View
        style={{
          width,
          height: tile,
          borderRadius: 21,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: on ? color.green : color.soft,
        }}
      >
        <View
          style={{
            width: tile,
            height: tile,
            borderRadius: 21,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: color.soft,
          }}
        >
          {row.point ? (
            <Image
              accessible={false}
              source={{ uri: "data:image/jpeg;base64," + photo }}
              style={{
                position: "absolute",
                width: crop,
                height: crop,
                left: edge(row.point.x),
                top: edge(row.point.y),
              }}
            />
          ) : (
            <Icon name="Saved" tint={color.muted} size={26} />
          )}
          <View
            style={{
              position: "absolute",
              left: 5,
              top: 5,
              minWidth: 21,
              height: 21,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? brand.yolk : brand.green,
            }}
          >
            <Text
              allowFontScaling={false}
              style={{
                fontFamily: font.bold,
                fontSize: 12,
                color: on ? brand.ink : brand.white,
              }}
            >
              {number}
            </Text>
          </View>
        </View>
        {on && (
          <View style={{ width: open - tile, paddingHorizontal: 12 }}>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={[s.number, { fontSize: 16, color: color.paper }]}
            >
              {name}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              style={[s.note, { color: color.paper }]}
            >
              {numbers(row.food)}
            </Text>
          </View>
        )}
      </Animated.View>
      {/* The names again, for a plate too full to carry them on the photo. */}
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={1.2}
        style={[
          s.note,
          {
            width: on ? open : tile,
            marginTop: 4,
            fontSize: 12,
            lineHeight: 15,
            minHeight: 30,
            textAlign: "center",
            color: row.uncertain ? color.red : color.ink,
          },
        ]}
      >
        {row.uncertain
          ? on
            ? "Please check this one"
            : "Check " + brief(name, 14).toLowerCase()
          : on
            ? ""
            : brief(name, 18)}
      </Text>
    </Pressable>
  );
}

/** Every food in the order of its number. The chosen one opens up. */
function FoodStrip({
  photo,
  rows,
  focus,
  inspect,
}: {
  photo: string;
  rows: Row[];
  focus: number | null;
  inspect: (id: number) => void;
}) {
  const { width } = useWindowDimensions();
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const at = rows.findIndex((row) => row.id === focus);
  useEffect(() => {
    if (at < 0) return;
    const middle = 20 + at * (tile + 8) + open / 2;
    list.current?.scrollTo({
      x: Math.max(0, middle - Math.min(640, width) / 2),
      animated: true,
    });
  }, [at, width]);
  return (
    <ScrollView
      ref={list}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
      keyboardShouldPersistTaps="handled"
    >
      {rows.map((row, i) => (
        <Tile
          key={row.id}
          photo={photo}
          row={row}
          number={i + 1}
          on={row.id === focus}
          onPress={() => inspect(row.id)}
        />
      ))}
    </ScrollView>
  );
}

function Step({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? color.pressed : color.soft,
      })}
    >
      <Icon name={icon} tint={color.green} weight={2.2} />
    </Pressable>
  );
}

function Tool({
  icon,
  title,
  label,
  onPress,
}: {
  icon: IconName;
  title: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 60,
        paddingHorizontal: 2,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} tint={color.green} size={22} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.3}
        style={{ fontFamily: font.semi, fontSize: 13, color: color.green }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** Under the photo: pick a food, set its weight, or correct what it is. */
export function FoodPanel({
  photo,
  rows,
  row,
  grams,
  whole,
  detail,
  personal,
  renaming,
  rename,
  inspect,
  change,
  replace,
  remove,
  mark,
}: {
  photo: string;
  rows: Row[];
  /** The chosen food, if any. */
  row?: Row;
  grams: string;
  /** What was served, which Half and All refer to. */
  whole: number;
  detail?: string;
  personal: Food[];
  renaming: boolean;
  rename: (open: boolean) => void;
  inspect: (id: number) => void;
  change: (grams: string) => void;
  replace: (food: Food) => void;
  remove?: () => void;
  /** Moves the dot, or adds one where the scan gave none. */
  mark?: () => void;
}) {
  const eaten = readDecimal(grams);
  const valid = eaten > 0 && eaten <= 10000;
  const name = row ? shortName(row.food) : "";
  const { fontScale } = useWindowDimensions();
  // Typing shows every digit. Otherwise one decimal says enough.
  const [typing, setTyping] = useState(false);
  const shown = valid && !typing ? display(eaten) : grams;
  const { tick } = rulerSteps(whole);
  const step = (by: number) =>
    change(
      String(Math.max(1, Math.round(((valid ? eaten : whole) + by) * 10) / 10)),
    );
  return (
    <View
      style={{
        marginTop: -24,
        paddingTop: 10,
        paddingBottom: 6,
        gap: 12,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        backgroundColor: color.paper,
        width: "100%",
        maxWidth: 640,
        alignSelf: "center",
      }}
    >
      <View
        style={{
          width: 40,
          height: 5,
          borderRadius: 3,
          alignSelf: "center",
          backgroundColor: color.track,
        }}
      />
      <FoodStrip
        photo={photo}
        rows={rows}
        focus={row?.id ?? null}
        inspect={inspect}
      />
      {row && (
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 20,
            }}
          >
            <Step
              icon="Less"
              label={"Less " + name}
              onPress={() => step(-tick)}
            />
            <View style={{ flex: 1, alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                <TextInput
                  accessibilityLabel={name + " grams"}
                  value={shown}
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  onChangeText={change}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  maxLength={7}
                  maxFontSizeMultiplier={1.15}
                  style={{
                    width: (shown.length * 23 + 10) * Math.min(1.15, fontScale),
                    minHeight: 52,
                    padding: 0,
                    textAlign: "right",
                    fontFamily: font.heavy,
                    fontSize: 40,
                    letterSpacing: -1,
                    color: valid ? color.ink : color.red,
                  }}
                />
                <Text style={[s.heading, { marginLeft: 4 }]}>g</Text>
              </View>
              <Text style={s.note}>
                {!valid
                  ? "Enter a weight in grams"
                  : Math.abs(eaten - whole) < 0.05
                    ? "All " + display(whole) + " g served"
                    : "of " + display(whole) + " g served"}
              </Text>
            </View>
            <Step
              icon="Add"
              label={"More " + name}
              onPress={() => step(tick)}
            />
          </View>
          <GramRuler
            key={row.id + ":" + whole}
            name={name}
            grams={valid ? eaten : whole}
            whole={whole}
            change={(n) => change(String(n))}
          />
          <View
            style={{
              flexDirection: "row",
              marginHorizontal: 12,
              borderTopWidth: 1,
              borderColor: color.line,
            }}
          >
            {mark && (
              <Tool
                icon="Move"
                title={row.point ? "Move dot" : "Add dot"}
                label={row.point ? "Move dot" : "Mark " + name + " on photo"}
                onPress={mark}
              />
            )}
            <Tool
              icon="Pen"
              title="Rename"
              label={"Rename " + name}
              onPress={() => rename(!renaming)}
            />
            {remove && (
              <Tool
                icon="Bin"
                title="Remove"
                label={"Remove " + name}
                onPress={remove}
              />
            )}
            <Tool
              icon="Undo"
              title="Reset"
              label={"Reset " + name}
              onPress={() => change(String(whole))}
            />
          </View>
          <View style={{ paddingHorizontal: 20 }}>
            <FoodDetail
              key={row.id + row.food.name}
              food={row.food}
              grams={grams}
              detail={detail}
              renaming={renaming}
              close={() => rename(false)}
              personal={personal}
              change={change}
              replace={replace}
            />
          </View>
        </>
      )}
    </View>
  );
}
