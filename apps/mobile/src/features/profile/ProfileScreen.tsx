import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { amount, estimateNeeds, type Needs, type Values } from "@diary/core";
import type { PersonStore, ProfileStore } from "../../book";
import { BringIntoView } from "../../ui/BringIntoView";
import { Disclosure } from "../../ui/Disclosure";
import { Toggle } from "../../ui/Toggle";
import { Action, color, Field, styles as s } from "../../ui/controls";
import { onHeader } from "../../ui/Header";
import { brand, font } from "../../ui/theme";
import { check, formFrom, isEmpty, type Errors, type Form } from "./form";
import { NeedsTable } from "./NeedsTable";

function Choices<T extends string>({
  title,
  options,
  value,
  error,
  change,
}: {
  title: string;
  options: { value: T; label: string; note?: string }[];
  value?: T;
  error?: string;
  change: (value: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title}>
      <Text style={[s.label, { marginBottom: 6 }]}>{title}</Text>
      <View style={{ gap: 8 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityHint={o.note}
              accessibilityState={{ checked: on }}
              onPress={() => change(o.value)}
              style={{
                minHeight: 48,
                justifyContent: "center",
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 18,
                backgroundColor: on ? color.green : color.paper,
              }}
            >
              <Text style={[s.label, { color: on ? color.paper : color.ink }]}>
                {o.label}
              </Text>
              {!!o.note && (
                <Text style={[s.note, on && { color: color.paper }]}>
                  {o.note}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={[s.note, { color: color.red, marginTop: 6 }]}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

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

export function ProfileScreen({
  store,
  person,
  today,
  goals,
  shared,
  syncing,
  touched,
  saved,
  removed,
  useEstimate,
}: {
  store: ProfileStore;
  person: PersonStore;
  today: string;
  goals: Values;
  shared: boolean;
  syncing: boolean;
  touched: () => void;
  saved: () => void;
  removed: () => void;
  useEstimate: () => void;
}) {
  const year = Number(today.slice(0, 4));
  const [stored] = useState(() => store.read());
  const [called] = useState(() => person.name() ?? "");
  const [name, setName] = useState(called);
  const [form, setForm] = useState(() => formFrom(stored));
  const [errors, setErrors] = useState<Errors>({});
  const [edited, setEdited] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState("");
  const { profile } = check(form, year);
  const needs = profile && estimateNeeds(profile, year);
  function change(next: Partial<Form>) {
    setForm({ ...form, ...next });
    const rest = { ...errors };
    for (const key of Object.keys(next)) delete rest[key as keyof Form];
    setErrors(rest);
    setFailure("");
    setEdited(true);
    touched();
  }
  function submit(then: () => void) {
    const renamed = name !== called;
    const onlyName = renamed && !stored && isEmpty(form);
    const result = check(form, year);
    setErrors(onlyName ? {} : result.errors);
    if (!onlyName && !result.profile) {
      setFailure("Check the highlighted details.");
      return;
    }
    try {
      if (edited && result.profile) store.save(result.profile);
      if (renamed) person.rename(name);
    } catch {
      setFailure("Couldn’t save your profile. Check available storage.");
      return;
    }
    then();
  }
  return (
    <>
      <Text style={s.note}>
        Used on this phone to estimate what you need each day. It is kept in
        your encrypted diary and never sent with a food scan.
        {syncing ? " Cloud sync includes it, encrypted." : ""}
        {shared
          ? " This diary is shared, so anyone using this unlocked app can see it."
          : ""}
      </Text>
      <View style={s.card}>
        <View style={s.row}>
          <Field
            title="What should we call you?"
            value={name}
            longest={30}
            change={(next) => {
              setName(next);
              setFailure("");
              touched();
            }}
          />
        </View>
        <Text style={s.note}>
          Optional. A nickname is fine. It stays on this phone, so backups and
          sync leave it out.
        </Text>
      </View>
      <View style={s.card}>
        <Text style={s.heading}>About you</Text>
        <View style={[s.row, { alignItems: "flex-start" }]}>
          <Field
            digits
            title="Year of birth"
            value={form.birthYear}
            placeholder="Such as 1998"
            error={errors.birthYear}
            change={(birthYear) => change({ birthYear })}
          />
          <Field
            numeric
            title="Height (cm)"
            value={form.heightCm}
            error={errors.heightCm}
            change={(heightCm) => change({ heightCm })}
          />
          <Field
            numeric
            title="Weight (kg)"
            value={form.weightKg}
            error={errors.weightKg}
            change={(weightKg) => change({ weightKg })}
          />
        </View>
        <Choices
          title="Sex used by the formula"
          value={form.sex}
          error={errors.sex}
          change={(sex) => change({ sex })}
          options={[
            { value: "female", label: "Female" },
            { value: "male", label: "Male" },
            { value: "unspecified", label: "Prefer not to say" },
          ]}
        />
      </View>
      <View style={s.card}>
        <Choices
          title="Usual activity"
          value={form.activity}
          error={errors.activity}
          change={(activity) => change({ activity })}
          options={[
            {
              value: "low",
              label: "Mostly sitting",
              note: "Desk work or study, little exercise",
            },
            {
              value: "moderate",
              label: "Moderately active",
              note: "On your feet often, or some exercise each week",
            },
            {
              value: "active",
              label: "Active",
              note: "Physical work, or exercise most days",
            },
            {
              value: "high",
              label: "Very active",
              note: "Heavy physical work or hard training every day",
            },
          ]}
        />
        <Choices
          title="Fitness goal"
          value={form.aim}
          error={errors.aim}
          change={(aim) => change({ aim })}
          options={[
            {
              value: "cut",
              label: "Cut",
              note: "Lose fat and keep muscle, with strength training",
            },
            {
              value: "gain",
              label: "Build muscle",
              note: "Eat more to grow, with strength training",
            },
            {
              value: "recomp",
              label: "Lose fat and build muscle",
              note: "Slower at both, with strength training",
            },
            {
              value: "lose",
              label: "Lose weight",
              note: "Without strength training",
            },
            { value: "maintain", label: "Stay at this weight" },
          ]}
        />
        <View>
          <Toggle
            title="One of these applies to me"
            on={form.care}
            change={() => change({ care: !form.care })}
          />
          <Text style={s.note}>
            Pregnant or breastfeeding, kidney disease, diabetes, a past or
            present eating disorder, or a diet set by a doctor. Only yes or no
            is saved.
          </Text>
        </View>
      </View>
      {!needs && (
        <Text style={s.note}>
          Fill in the details above to see your estimated daily needs.
        </Text>
      )}
      {needs?.kind === "unavailable" && (
        <View style={s.card}>
          <Text style={s.heading}>No estimate for you</Text>
          <Text style={s.text}>{needs.reason}</Text>
        </View>
      )}
      {needs?.kind === "ready" && (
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
      {!!failure && (
        <Text accessibilityRole="alert" style={{ color: color.red }}>
          {failure}
        </Text>
      )}
      {needs?.kind === "ready" && (
        <>
          <Action
            title={
              edited || name !== called
                ? "Save and use for my goals"
                : "Use for my goals"
            }
            onPress={() => submit(useEstimate)}
          />
          <Text style={s.note}>
            You can check and change each goal before anything is saved there.
          </Text>
        </>
      )}
      <Action
        title="Save profile"
        kind={needs?.kind === "ready" ? "light" : "primary"}
        onPress={() => submit(saved)}
      />
      {stored &&
        (removing ? (
          <BringIntoView when>
            <View style={s.card}>
              <Text style={s.text}>
                {called
                  ? "Delete your name and these details?"
                  : "Delete these details?"}{" "}
                Your goals and meals stay.
              </Text>
              <View style={s.row}>
                <Action
                  title="Delete profile"
                  kind="danger"
                  onPress={() => {
                    try {
                      store.remove();
                      person.rename("");
                    } catch {
                      setFailure("Couldn’t delete your profile. Try again.");
                      return;
                    }
                    removed();
                  }}
                />
                <Action
                  title="Keep profile"
                  kind="light"
                  onPress={() => setRemoving(false)}
                />
              </View>
            </View>
          </BringIntoView>
        ) : (
          <Action
            title="Delete my details"
            kind="light"
            onPress={() => setRemoving(true)}
          />
        ))}
    </>
  );
}
