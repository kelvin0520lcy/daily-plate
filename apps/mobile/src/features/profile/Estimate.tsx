import { Text, View } from "react-native";
import { amount, type Needs, type Values } from "@diary/core";
import { Disclosure } from "../../ui/Disclosure";
import { styles as s } from "../../ui/controls";
import { onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";
import { NeedsTable } from "./NeedsTable";

function Working({ needs }: { needs: Extract<Needs, { kind: "ready" }> }) {
  return (
    <Disclosure title="How this is worked out">
      <Text style={s.text}>
        At rest you use about {amount("energy", needs.resting)} kcal a day. With
        your activity that becomes {amount("energy", needs.maintenance)} kcal,
        which is what keeps your weight steady.
      </Text>
      <Text style={s.note}>
        Calories at rest: Mifflin-St Jeor formula, 1990. Activity levels:
        European Food Safety Authority, 2013.
      </Text>
      <Text style={s.note}>
        Cutting or losing weight takes off up to 500 kcal a day, from the 2013
        US obesity guideline. Building muscle adds about 360 kcal, from Slater
        and colleagues, 2019. Doing both takes off up to 250 kcal. That is our
        own middle point, because a 2022 review found muscle gain stops at a gap
        of about 500 kcal.
      </Text>
      <Text style={s.note}>
        Protein: {needs.proteinPerKg} g for each kg of body weight. Singapore’s
        HealthHub suggests 0.8 g, or 1.2 g from age 50. Studies support 1.2 g
        while losing weight and 1.6 g for building muscle. Cutting and doing
        both use 2 g, the top of the range from the International Society of
        Sports Nutrition, 2017.
      </Text>
      <Text style={s.note}>
        Fat, saturated fat, fibre and sodium: World Health Organization healthy
        diet advice. Carbohydrate is what remains. Total sugar has no estimate
        because the advice covers added and free sugars only.
      </Text>
      <Text style={s.note}>
        The calorie formula was more than 10% off for about one in five people
        tested. Watch your weight for a few weeks and adjust.
      </Text>
    </Disclosure>
  );
}

/** What the saved or typed details come to, or why there is no estimate. */
export function Estimate({ needs, goals }: { needs: Needs; goals: Values }) {
  return (
    <>
      {needs.kind === "unavailable" && (
        <View style={s.card}>
          <Text style={s.heading}>No estimate for you</Text>
          <Text style={s.text}>{needs.reason}</Text>
        </View>
      )}
      {needs.kind === "ready" && (
        <>
          <View
            accessible
            style={{
              backgroundColor: brand.green,
              borderRadius: 24,
              padding: 18,
              gap: 4,
            }}
          >
            <Text style={onHeader.note}>Estimated daily needs</Text>
            <Text
              style={{
                color: brand.white,
                fontFamily: font.heavy,
                fontSize: 34,
                lineHeight: 41,
              }}
            >
              About {amount("energy", needs.targets.energy!)} kcal
            </Text>
            <Text style={onHeader.note}>
              and {needs.targets.protein} g protein. A starting point, not
              medical advice.
            </Text>
          </View>
          <View style={s.card}>
            <NeedsTable estimate={needs.targets} current={goals} />
            {needs.notes.map((note) => (
              <Text key={note} style={s.note}>
                {note}
              </Text>
            ))}
            <Working needs={needs} />
          </View>
        </>
      )}
    </>
  );
}
