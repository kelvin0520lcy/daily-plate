import { useEffect, useRef, useState } from "react";
import { Linking, View, Text, Modal, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardSpace } from "../../ui/KeyboardSpace";
import {
  display,
  readable,
  barcodePattern,
  keys,
  sameBarcodes,
  inSentence,
  mealNumbers,
  scale,
  type Food,
  type Values,
} from "@diary/core";
import { Action, styles as s, Field } from "../../ui/controls";
import { HeaderButton, PageHeader } from "../../ui/Header";
import { brand, color } from "../../ui/theme";

import { PhotoScan } from "./camera/PhotoScan";
import type { Mode } from "@diary/contracts";
import type { Camera, Login, Product, ProductLookup } from "./model";

type Online = { state: "busy" | "missing" | "failed" } | { food: Product };

/** Two numbers for the amount the values stand for. */
const numbers = ({ energy, protein }: Values) =>
  mealNumbers(energy ?? null, protein ?? null);
function sameLabel(a: Food, b: Food) {
  return (
    readable(a.name) === readable(b.name) &&
    a.basis === b.basis &&
    keys.every((key) => a.values[key] === b.values[key])
  );
}
export function PackagedFood({
  login,
  camera: Lens,
  personal,
  logged,
  lookUp,
  add,
  start = false,
}: {
  login?: Login;
  camera?: Camera;
  personal: Food[];
  /** The label last logged with a barcode. */
  logged?: (code: string) => Food | undefined;
  lookUp?: ProductLookup;
  add: (foods: Food[]) => void;
  /** Opens at once, when that is what was asked for. */
  start?: boolean;
}) {
  const [photo, select] = useState<{ mode: Mode; sample: boolean }>();
  const [open, show] = useState(start);
  const [code, setCode] = useState("");
  const [camera, shoot] = useState(false);
  const [online, setOnline] = useState<Online>();
  const job = useRef<AbortController>(undefined);
  useEffect(() => () => job.current?.abort(), []);
  function enter(value: string) {
    job.current?.abort();
    setOnline(undefined);
    shoot(false);
    setCode(value);
  }
  function close() {
    enter("");
    select(undefined);
    show(false);
  }
  function chooseFood({ volume: _volume, ...food }: Product) {
    add([food]);
    close();
  }
  /** Labels on this phone, the last one logged first. */
  function known(barcode: string) {
    if (!barcodePattern.test(barcode)) return [];
    const codes = sameBarcodes(barcode);
    const last = logged?.(barcode);
    return [
      ...(last ? [last] : []),
      ...personal.filter((f) => f.barcode && codes.includes(f.barcode)),
    ].filter((f, i, all) => all.findIndex((o) => sameLabel(o, f)) === i);
  }
  async function find(barcode: string) {
    if (!lookUp) return;
    job.current?.abort();
    const current = new AbortController();
    job.current = current;
    setOnline({ state: "busy" });
    let result: Online;
    try {
      const food = await lookUp(barcode, current.signal);
      result = food ? { food } : { state: "missing" };
    } catch {
      result = { state: "failed" };
    }
    if (!current.signal.aborted) setOnline(result);
  }
  const valid = barcodePattern.test(code);
  const matches = known(code);
  const state = online && "state" in online ? online.state : undefined;
  const found = online && "food" in online ? online.food : undefined;
  const unit = (food: Food) => (food === found && found.volume ? " mL" : " g");
  const typeLabel = () =>
    chooseFood({
      ...(valid && { barcode: code }),
      name: "",
      basis: 100,
      amount: 0,
      values: {},
    });
  return (
    <>
      <Action kind="light" title="Packaged food" onPress={() => show(true)} />
      {open && (
        <Modal onRequestClose={close} animationType="slide">
          <SafeAreaView
            edges={["top", "left", "right"]}
            style={{ flex: 1, backgroundColor: brand.green }}
          >
            <SafeAreaView
              edges={["bottom"]}
              style={{ flex: 1, backgroundColor: color.paper }}
            >
              <KeyboardSpace>
                <ScrollView
                  key={photo?.mode ?? "codes"}
                  style={s.page}
                  keyboardShouldPersistTaps="handled"
                >
                  <PageHeader
                    title="Packaged food"
                    back="Close"
                    leave={close}
                  />
                  <View style={s.body}>
                    {photo ? (
                      <PhotoScan
                        {...photo}
                        login={login}
                        lens={Lens}
                        personal={personal}
                        typeInstead={typeLabel}
                        accept={(foods) => {
                          add(
                            foods.map((food) =>
                              photo.mode === "label" && valid
                                ? { ...food, barcode: code }
                                : food,
                            ),
                          );
                          close();
                        }}
                      />
                    ) : (
                      <>
                        <View
                          style={{
                            backgroundColor: brand.green,
                            padding: 18,
                            gap: 12,
                            borderRadius: 14,
                          }}
                        >
                          <Text style={[s.heading, { color: brand.white }]}>
                            Scan the barcode
                          </Text>
                          {camera && Lens ? (
                            <Lens
                              read={(value) => {
                                enter(value);
                                // Typed digits wait for a tap, because the
                                // start of a long code can look complete.
                                if (
                                  barcodePattern.test(value) &&
                                  !known(value).length
                                )
                                  void find(value);
                              }}
                            />
                          ) : (
                            <HeaderButton
                              bright
                              title="Scan a barcode"
                              disabled={!Lens}
                              onPress={() => shoot(true)}
                            />
                          )}
                        </View>
                        <View style={s.row}>
                          <Field
                            title="Barcode"
                            digits
                            placeholder="Or type the digits"
                            value={code}
                            change={(v) => enter(v.trim())}
                          />
                        </View>
                        {!code && (
                          <Text style={s.note}>
                            Products you have logged come back with their label.
                            {lookUp &&
                              " New ones are looked up on Open Food Facts, which only gets the barcode number."}
                          </Text>
                        )}
                        {!!code && !valid && (
                          <Text style={s.note}>
                            Use 8, 12, 13 or 14 digits.
                          </Text>
                        )}
                        {[...matches, ...(found ? [found] : [])].map((food) => (
                          <View
                            style={s.card}
                            key={JSON.stringify([food.name, food.values])}
                          >
                            <Text style={s.heading}>{readable(food.name)}</Text>
                            {food.amount > 0 && (
                              <View>
                                <Text style={s.label}>
                                  {(food === found
                                    ? "Serving on the label, "
                                    : "Your portion, ") +
                                    display(food.amount) +
                                    unit(food)}
                                </Text>
                                <Text style={s.number}>
                                  {numbers(scale(food).scaled)}
                                </Text>
                              </View>
                            )}
                            <Text style={s.note}>
                              {"Label per " +
                                food.basis +
                                unit(food) +
                                ": " +
                                inSentence(numbers(food.values))}
                            </Text>
                            {food === found && (
                              <>
                                {found.volume && (
                                  <Text style={s.note}>
                                    On the next screen, enter the mL you drank
                                    where it asks for grams.
                                  </Text>
                                )}
                                <Text style={s.note}>
                                  Anyone can edit these values, so check them
                                  against the pack.
                                </Text>
                                <Text
                                  accessibilityRole="link"
                                  style={[
                                    s.note,
                                    { textDecorationLine: "underline" },
                                  ]}
                                  onPress={() =>
                                    void Linking.openURL(
                                      "https://world.openfoodfacts.org/product/" +
                                        code,
                                    ).catch(() => {})
                                  }
                                >
                                  From Open Food Facts (ODbL)
                                </Text>
                              </>
                            )}
                            <Action
                              title={"Use " + readable(food.name)}
                              onPress={() => chooseFood(food)}
                            />
                          </View>
                        ))}
                        {valid && !matches.length && !found && (
                          <View
                            accessibilityLiveRegion="polite"
                            style={{ gap: 10 }}
                          >
                            <Text style={s.heading}>
                              {state === "busy"
                                ? "Looking up this barcode…"
                                : "New barcode"}
                            </Text>
                            {state !== "busy" && (
                              <Text style={s.note}>
                                {state === "missing"
                                  ? "Open Food Facts has no label for it. "
                                  : state === "failed"
                                    ? "Couldn’t reach Open Food Facts. "
                                    : ""}
                                Add the label once. After you save the meal,
                                this barcode brings it back.
                              </Text>
                            )}
                            {lookUp && (!state || state === "failed") && (
                              <Action
                                title={
                                  state === "failed"
                                    ? "Try again"
                                    : "Look up online"
                                }
                                onPress={() => void find(code)}
                              />
                            )}
                          </View>
                        )}
                        <View style={s.row}>
                          <View style={{ flexGrow: 1 }}>
                            <Action
                              kind="light"
                              title="Photo of label"
                              disabled={!Lens}
                              onPress={() => {
                                shoot(false);
                                select({ mode: "label", sample: false });
                              }}
                            />
                          </View>
                          <View style={{ flexGrow: 1 }}>
                            <Action
                              kind="light"
                              title="Type label values"
                              onPress={typeLabel}
                            />
                          </View>
                        </View>
                      </>
                    )}
                  </View>
                </ScrollView>
              </KeyboardSpace>
            </SafeAreaView>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}
