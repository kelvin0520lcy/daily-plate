import { useState } from "react";
import { View, Text, Modal, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardSpace } from "../../ui/KeyboardSpace";
import { readable, barcodePattern, type Food } from "@diary/core";
import { Action, styles as s, Field } from "../../ui/controls";
import { HeaderButton, PageHeader } from "../../ui/Header";
import { brand, color } from "../../ui/theme";

import { PhotoScan } from "./camera/PhotoScan";
import type { Mode } from "@diary/contracts";
import type { Camera, Login } from "./model";
function canonical(code: string) {
  return code.length === 12 ? "0" + code : code;
}
export function PackagedFood({
  login,
  camera: Lens,
  personal,
  add,
  start = false,
}: {
  login?: Login;
  camera?: Camera;
  personal: Food[];
  add: (foods: Food[]) => void;
  /** Opens at once, when that is what was asked for. */
  start?: boolean;
}) {
  const [photo, select] = useState<{ mode: Mode; sample: boolean }>();
  const [open, show] = useState(start);
  const [code, setCode] = useState("");
  const [camera, shoot] = useState(false);
  function close() {
    select(undefined);
    show(false);
    shoot(false);
    setCode("");
  }
  function chooseFood(food: Food) {
    add([food]);
    close();
  }
  const valid = barcodePattern.test(code);
  const matches = valid
    ? personal.filter(
        (f) => f.barcode && canonical(f.barcode) === canonical(code),
      )
    : [];
  return (
    <>
      <Action title="Packaged food" onPress={() => show(true)} />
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
                            borderRadius: 28,
                          }}
                        >
                          <Text style={[s.heading, { color: brand.white }]}>
                            Scan the barcode
                          </Text>
                          {camera && Lens ? (
                            <Lens
                              read={(value) => {
                                setCode(value);
                                shoot(false);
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
                            change={(v) => {
                              shoot(false);
                              setCode(v.trim());
                            }}
                          />
                        </View>
                        <Text style={s.note}>
                          Search your favourites on this device. Save a new
                          label as a favourite to recognise it next time.
                        </Text>
                        {!!code && !valid && (
                          <Text style={s.note}>
                            Use 8, 12, 13 or 14 digits.
                          </Text>
                        )}
                        {matches.map((food, i) => (
                          <View style={s.card} key={i}>
                            <Text style={s.heading}>{readable(food.name)}</Text>
                            <Text style={s.text}>
                              {food.amount} g portion
                              {food.values.energy != null &&
                                ", " +
                                  food.values.energy +
                                  " kcal per " +
                                  food.basis +
                                  " g"}
                            </Text>
                            <Action
                              title={"Use " + readable(food.name)}
                              onPress={() => chooseFood(food)}
                            />
                          </View>
                        ))}
                        {valid && !matches.length && (
                          <>
                            <Text style={s.heading}>No saved label yet</Text>
                            <Action
                              title="Enter label"
                              onPress={() =>
                                chooseFood({
                                  barcode: code,
                                  name: "",
                                  basis: 100,
                                  amount: 0,
                                  values: {},
                                })
                              }
                            />
                          </>
                        )}
                        {!camera && (
                          <>
                            <View style={s.card}>
                              <Action
                                title="Photo of label"
                                disabled={!Lens}
                                onPress={() =>
                                  select({ mode: "label", sample: false })
                                }
                              />
                            </View>
                          </>
                        )}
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
