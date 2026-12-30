import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { type Food, readable, type Order } from "@diary/core";
import { Action, color, styles as s } from "../../../ui/controls";
import type { PreviousPlate } from "../estimation/personalAmounts";
import type { Camera, Login } from "../model";
import { PlatePhoto } from "../review/PhotoReview";
import { type ApplyMeal, Portions } from "../review/Portions";
import { DishSearch } from "./DishSearch";
import { EstimateOptions } from "./EstimateOptions";
import { PhotoPicker } from "./PhotoPicker";
import { SignIn } from "./SignIn";
import { useMealAnalysis, type Vision } from "./useMealAnalysis";

const pill = {
  minHeight: 48,
  justifyContent: "center",
  paddingHorizontal: 16,
  borderRadius: 24,
  backgroundColor: color.paper,
} as const;

interface Props {
  personal?: Food[];
  sodiumLimit?: number;
  recent?: () => PreviousPlate[];
  reveal?: () => void;
  estimated?: (ready: boolean) => void;
  camera?: Camera;
  vision?: Vision;
  login?: Login;
  orders: Order[];
  manual: (photo?: string) => void;
  apply: ApplyMeal;
}
export function MealCamera({
  sodiumLimit,
  personal,
  recent,
  reveal,
  estimated,
  camera,
  vision,
  login,
  orders,
  manual,
  apply,
}: Props) {
  const [history] = useState(
    () => recent?.().map(({ caption, items }) => ({ caption, items })) ?? [],
  );
  const [keep, setKeep] = useState(true);
  const [cost, setCost] = useState("");
  const [signing, setSigning] = useState(false);
  const analysis = useMealAnalysis({ vision, login, orders });
  const {
    analyseWith,
    busy,
    cancel,
    cloud,
    details,
    foods,
    message,
    original,
    photo,
    points,
    portion,
    query,
    retake,
    scan,
    select,
    setQuery,
    thumb,
    title,
    uncertain,
  } = analysis;
  const thumbnail = vision?.thumbnail;
  // Wait until the result replaces the focused search field on Android.
  useEffect(() => {
    if (!title || busy) return;
    reveal?.();
  }, [title, busy, reveal, cloud]);
  const ready = !!photo && foods.length > 0;
  useEffect(() => {
    estimated?.(ready);
  }, [estimated, ready]);
  const dishSearch = (
    <DishSearch
      key={title}
      query={query}
      change={setQuery}
      select={select}
      orders={orders}
      replaceScan={cloud}
    />
  );
  const reviewOptions = (studySelected = false) => (
    <EstimateOptions
      analysis={analysis}
      studySelected={studySelected}
      canKeepPhoto={!!thumbnail}
      keep={keep}
      toggleKeep={() => setKeep(!keep)}
    />
  );
  if (!photo)
    return (
      <PhotoPicker
        camera={camera}
        vision={vision}
        scanning={!!scan}
        dishHint={analysis.dishHint}
        validHint={analysis.validHint}
        message={message}
        changeDishHint={analysis.setDishHint}
        capture={analysis.inspect}
        choosePhoto={analysis.choosePhoto}
        manual={() => manual()}
      />
    );
  const startOver = () => {
    retake();
    setKeep(true);
    setCost("");
    setSigning(false);
  };
  // The review waits for the saved copy of the photo.
  const reviewing = !busy && foods.length > 0 && !(thumbnail && thumb === null);
  const photoBar = (
    <>
      <View style={[pill, { flexShrink: 1 }]}>
        <Text
          style={s.label}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {cloud ? "Estimated by GPT" : "Offline estimate"}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retake"
        onPress={startOver}
        style={pill}
      >
        <Text style={[s.label, { color: color.green }]}>Retake</Text>
      </Pressable>
    </>
  );
  const header = (
    <>
      {!cloud && login && !scan && (
        <>
          {signing && (
            <Text style={s.note}>
              Sign in to send this photo and its dish name now. Avoid personal
              details. OpenAI may retain inputs for up to 30 days.
            </Text>
          )}
          {signing ? (
            <SignIn
              login={login}
              done={(fn) => {
                setSigning(false);
                analyseWith(fn);
              }}
            />
          ) : (
            <Action
              title="Sign in for GPT analysis"
              kind="light"
              onPress={() => setSigning(true)}
            />
          )}
        </>
      )}
      {!!message && (
        <Text
          accessibilityRole="alert"
          style={foods.length ? s.note : [s.text, { color: color.red }]}
        >
          {message}
        </Text>
      )}
      {!!title && (
        <Text style={[s.heading, { fontSize: 27 }]}>
          {readable(title.slice(0, 1).toUpperCase() + title.slice(1))}
        </Text>
      )}
    </>
  );
  return (
    <>
      {foods.length && !busy ? (
        !reviewing && <PlatePhoto photo={photo}>{photoBar}</PlatePhoto>
      ) : (
        <View style={s.row}>
          <Image
            accessibilityLabel="Meal crop"
            style={{ width: 98, height: 98, borderRadius: 20 }}
            source={{ uri: "data:image/jpeg;base64," + photo }}
          />
          <View style={[s.row, { flex: 1, justifyContent: "space-between" }]}>
            <Text style={s.kicker}>
              {busy ? "Analysing…" : "On this phone"}
            </Text>
            <Action title="Retake" kind="light" onPress={startOver} />
          </View>
        </View>
      )}
      {busy ? (
        <>
          <ActivityIndicator />
          <Text style={s.heading}>{busy}</Text>
          <Action kind="light" title="Cancel analysis" onPress={cancel} />
        </>
      ) : (
        <>
          {!reviewing && header}
          {!reviewing && reviewOptions()}
          {reviewing ? (
            <Portions
              sodiumLimit={sodiumLimit}
              reviewOptions={reviewOptions}
              changeDish={cloud ? dishSearch : undefined}
              history={history}
              personal={personal}
              reveal={reveal}
              photo={photo}
              orders={orders}
              key={title + String(cloud) + String(!!original)}
              foods={foods}
              dish={title}
              details={details}
              uncertain={uncertain}
              points={points}
              photoBar={photoBar}
              header={header}
              cost={cost}
              price={setCost}
              apply={(foods, cost, edit, dish, _photo, labels) =>
                apply(
                  foods,
                  cost,
                  edit,
                  dish,
                  keep && thumb ? thumb : undefined,
                  keep && thumb ? labels : undefined,
                )
              }
              cloud={cloud}
              portion={portion}
            />
          ) : !foods.length && title ? (
            <Text accessibilityLiveRegion="polite" style={s.text}>
              No offline nutrition match for this suggestion. Choose another
              dish or enter the ingredients manually.
            </Text>
          ) : null}
          {!cloud && dishSearch}
          <Action
            title="Enter manually"
            kind="light"
            disabled={!!thumbnail && thumb === null}
            onPress={() => manual(keep && thumb ? thumb : undefined)}
          />
        </>
      )}
    </>
  );
}
