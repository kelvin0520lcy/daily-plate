import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Image, Pressable, Text, View } from "react-native";
import {
  type Currency,
  type Food,
  type MealKind,
  readable,
  type Order,
} from "@diary/core";
import { Icon } from "../../../ui/art";
import { Action, styles as s } from "../../../ui/controls";
import { HeaderButton, onHeader, PageHeader } from "../../../ui/Header";
import { brand } from "../../../ui/theme";
import type { PreviousPlate } from "../estimation/personalAmounts";
import type { Camera, Edits, Login, PhotoWork } from "../model";
import { type ApplyMeal, Portions } from "../review/Portions";
import { DishSearch } from "./DishSearch";
import { EstimateOptions } from "./EstimateOptions";
import { PhotoPicker } from "./PhotoPicker";
import { ScanProgress } from "./ScanProgress";
import { SignIn } from "./SignIn";
import { useMealAnalysis, type Vision } from "./useMealAnalysis";

const pill = {
  minHeight: 48,
  justifyContent: "center",
  paddingHorizontal: 18,
  borderRadius: 10,
  backgroundColor: brand.white,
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
  leave: () => void;
  /** Questions from the shell, such as whether to drop this meal. */
  notice?: ReactNode;
  /** An earlier day the meal is saved to, such as "yesterday". */
  day?: string;
  kind?: MealKind;
  changeKind?: (kind: MealKind) => void;
  currency?: Currency;
  changeCurrency?: (currency: Currency) => void;
  /** A photo meal from before the app was closed. */
  restored?: PhotoWork;
  /** Reports the photo meal as it changes, or nothing once it is gone. */
  hold?: (work?: PhotoWork) => void;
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
  leave,
  notice,
  day,
  kind,
  changeKind,
  currency,
  changeCurrency,
  restored,
  hold,
}: Props) {
  const [history] = useState(
    () => recent?.().map(({ caption, items }) => ({ caption, items })) ?? [],
  );
  const [keep, setKeep] = useState(restored?.keep ?? true);
  const [cost, setCost] = useState(restored?.cost ?? "");
  const [signing, setSigning] = useState(false);
  const analysis = useMealAnalysis({
    vision,
    login,
    orders,
    restored: restored?.analysis,
  });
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
    snapshot,
    thumb,
    title,
    uncertain,
  } = analysis;
  const thumbnail = vision?.thumbnail;
  const work = useRef(restored);
  useEffect(() => {
    work.current = snapshot && {
      analysis: snapshot,
      cost,
      keep,
      edits: work.current?.edits,
    };
    hold?.(work.current);
  }, [snapshot, cost, keep, hold]);
  // Closing this screen must not report its portions as removed.
  useEffect(
    () => () => {
      work.current = undefined;
    },
    [],
  );
  const holdEdits = useCallback(
    (edits?: Edits) => {
      if (!work.current) return;
      work.current = { ...work.current, edits };
      hold?.(work.current);
    },
    [hold],
  );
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
      title={title ? undefined : "Search for the dish"}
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
      <>
        <PageHeader title="Add a photo" back="Cancel" leave={leave} />
        <View style={s.body}>
          {notice}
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
        </View>
      </>
    );
  const startOver = () => {
    retake();
    setKeep(true);
    setCost("");
    setSigning(false);
  };
  // The review waits for the saved copy of the photo.
  const reviewing = !busy && foods.length > 0 && !(thumbnail && thumb === null);
  const enter = () => manual(keep && thumb ? thumb : undefined);
  const waiting = !!thumbnail && thumb === null;
  if (busy)
    return (
      <ScanProgress
        photo={photo}
        running
        title="Checking your meal"
        text={
          busy +
          (scan ? " This can take up to half a minute." : "") +
          " Your photo stays here until it’s done."
        }
      >
        {!!scan && (
          <Text style={[onHeader.note, { textAlign: "center" }]}>
            If you cancel now, this may still count as a scan.
          </Text>
        )}
        <HeaderButton title="Cancel" label="Cancel analysis" onPress={cancel} />
      </ScanProgress>
    );
  if (analysis.stopped)
    return (
      <ScanProgress
        photo={photo}
        running={false}
        title="The check didn’t finish"
        text={
          analysis.stopped +
          " Your photo is still here and nothing was saved to your diary."
        }
      >
        {!!scan && (
          <HeaderButton bright title="Try again" onPress={analysis.tryAgain} />
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <View style={{ flexGrow: 1 }}>
            <HeaderButton
              title="Estimate offline"
              onPress={analysis.estimateOffline}
            />
          </View>
          <View style={{ flexGrow: 1 }}>
            <HeaderButton
              title="Type it in"
              onPress={() => {
                if (!waiting) enter();
              }}
            />
          </View>
        </View>
        <HeaderButton title="Take another photo" onPress={startOver} />
        {!!scan && (
          <Text style={[onHeader.note, { textAlign: "center" }]}>
            Trying again may use another scan.
          </Text>
        )}
      </ScanProgress>
    );
  const photoBar = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retake"
        onPress={startOver}
        style={pill}
      >
        <Text
          maxFontSizeMultiplier={1.2}
          style={[s.label, { color: brand.ink }]}
        >
          Retake
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancel"
        onPress={leave}
        style={[
          pill,
          { width: 48, paddingHorizontal: 0, alignItems: "center" },
        ]}
      >
        <Icon name="Close" tint={brand.ink} size={22} />
      </Pressable>
    </>
  );
  const signIn = (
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
    </>
  );
  const heading = (
    <>
      {!!message && (
        // It says what to do next. Nothing has gone wrong.
        <Text accessibilityRole="alert" style={foods.length ? s.note : s.text}>
          {message}
        </Text>
      )}
    </>
  );
  // The review puts the name beside its totals.
  const name = !!title && (
    <View style={{ gap: 2 }}>
      <Text style={s.title}>
        {readable(title.slice(0, 1).toUpperCase() + title.slice(1))}
      </Text>
      <Text style={s.note}>
        {cloud ? "Estimated by GPT" : "Offline estimate"}
      </Text>
    </View>
  );
  const byHand = (
    <Action
      title="Enter manually"
      kind="light"
      disabled={waiting}
      onPress={enter}
    />
  );
  if (reviewing)
    return (
      <Portions
        sodiumLimit={sodiumLimit}
        reviewOptions={reviewOptions}
        changeDish={dishSearch}
        history={history}
        personal={personal}
        reveal={reveal}
        photo={photo}
        orders={orders}
        key={title + String(cloud) + String(!!original)}
        foods={foods}
        start={foods === restored?.analysis.foods ? restored.edits : undefined}
        changed={holdEdits}
        dish={title}
        details={details}
        uncertain={uncertain}
        points={points}
        photoBar={photoBar}
        notice={notice}
        day={day}
        kind={kind}
        changeKind={changeKind}
        currency={currency}
        changeCurrency={changeCurrency}
        header={
          <>
            {heading}
            {signIn}
          </>
        }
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
      >
        {byHand}
      </Portions>
    );
  return (
    <>
      <PageHeader title="Which dish is this?" back="Cancel" leave={leave} />
      <View style={s.body}>
        {notice}
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Image
            accessibilityLabel="Meal crop"
            style={{ width: 112, height: 112, borderRadius: 4 }}
            source={{ uri: "data:image/jpeg;base64," + photo }}
          />
          <Action title="Retake" kind="light" onPress={startOver} />
        </View>
        {heading}
        {name}
        {!foods.length && !!title && (
          <Text accessibilityLiveRegion="polite" style={s.text}>
            No offline nutrition match for this suggestion. Choose another dish
            or enter the ingredients manually.
          </Text>
        )}
        {dishSearch}
        {reviewOptions()}
        {byHand}
        {signIn}
      </View>
    </>
  );
}
