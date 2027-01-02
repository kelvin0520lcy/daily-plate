import { AppIcon } from "../ui/AppIcon";
import Constants from "expo-constants";
import { useState, useEffect } from "react";
import { ActivityIndicator, Text, View, Platform } from "react-native";
import { randomUUID } from "expo-crypto";
import { useFonts } from "expo-font";
import { GochiHand_400Regular } from "@expo-google-fonts/gochi-hand/400Regular";
import { RedHatDisplay_700Bold } from "@expo-google-fonts/red-hat-display/700Bold";
import { RedHatDisplay_800ExtraBold } from "@expo-google-fonts/red-hat-display/800ExtraBold";
import { RedHatText_400Regular } from "@expo-google-fonts/red-hat-text/400Regular";
import { RedHatText_600SemiBold } from "@expo-google-fonts/red-hat-text/600SemiBold";
import { RedHatText_700Bold } from "@expo-google-fonts/red-hat-text/700Bold";
import { scanClient } from "../platform/account/scanClient";
import { recognise } from "../platform/camera/vision";
import {
  browsePlate,
  pickPlate,
  thumbnail,
  discardPhotos,
} from "../platform/camera/photo";
import { NativeCamera } from "../platform/camera/NativeCamera";
import { openFoodFacts } from "../platform/openFoodFacts";
import { appearance } from "../platform/appearance";
import { reminders } from "../platform/reminders";
import { openDiary, accounts } from "../platform/session";
import { type Problem, problemOf, problems } from "./problems";
import { AppShell } from "../shell/AppShell";
import { noReminders } from "../features/reminders/model";
import { Action, styles } from "../ui/controls";
import { font } from "../ui/theme";

import {
  registerProfile,
  authenticateProfile,
  type Profile,
} from "../platform/account/profiles";
const key = process.env.EXPO_PUBLIC_PLATE_TEST_KEY;
async function session(profile?: Profile, entering = false) {
  const book = await openDiary(profile, entering);
  const login = scanClient(key, randomUUID, fetch, book.vault);
  return {
    ...book,
    login,
    cloud: key && login ? book.cloudFor(key, login) : undefined,
  };
}
const version =
  (Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? "dev") +
  " (Build " +
  (Constants.nativeBuildVersion ??
    (Platform.OS === "android"
      ? Constants.expoConfig?.android?.versionCode
      : Constants.expoConfig?.ios?.buildNumber) ??
    "local") +
  ")";
let opening: ReturnType<typeof session> | undefined;
function connect() {
  if (!opening) {
    try {
      discardPhotos();
    } catch {
      /* cache cleanup must not block offline access */
    }
  }
  return (opening ??= Promise.resolve()
    .then(() => session(accounts.current()))
    .catch((error) => {
      opening = undefined;
      throw error;
    }));
}
export function Startup() {
  const [loaded, fontError] = useFonts({
    [font.text]: RedHatText_400Regular,
    [font.semi]: RedHatText_600SemiBold,
    [font.bold]: RedHatText_700Bold,
    [font.display]: RedHatDisplay_700Bold,
    [font.heavy]: RedHatDisplay_800ExtraBold,
    [font.hand]: GochiHand_400Regular,
  });
  const [retry, setRetry] = useState(0);
  const [problem, setProblem] = useState<Problem>();
  const [diary, setDiary] = useState<Awaited<ReturnType<typeof session>>>();
  useEffect(() => {
    let active = true;
    connect().then(
      (value) => {
        if (active) setDiary(value);
      },
      (error) => {
        if (active) setProblem(problemOf(error));
      },
    );
    return () => {
      active = false;
    };
  }, [retry]);
  if (diary && (loaded || fontError))
    return (
      <AppShell
        version={version}
        key={retry}
        login={diary.login}
        cloud={diary.cloud}
        account={
          diary.label || diary.login
            ? {
                label: diary.label,
                review: diary.review,
                register: (email, password, name, signal) =>
                  registerProfile(key ?? "", email, password, name, signal),
                async enter(email, password, allow, signal) {
                  if (!key || diary.label) throw Error("Unavailable");
                  const profile = await authenticateProfile(
                    key,
                    email,
                    password,
                    allow,
                    signal,
                    randomUUID,
                  );
                  if (signal.aborted) throw Error("Cancelled");
                  const next = await session(profile, true);
                  try {
                    if (signal.aborted) throw Error("Cancelled");
                    diary.login?.signOut?.();
                    accounts.activate(profile);
                  } catch (error) {
                    next.close();
                    throw error;
                  }
                  try {
                    diary.close();
                  } finally {
                    opening = Promise.resolve(next);
                    setDiary(next);
                    setRetry((n) => n + 1);
                  }
                },
                leave() {
                  if (!diary.label) return;
                  diary.login?.signOut?.();
                  accounts.clear();
                  try {
                    diary.close();
                  } finally {
                    opening = undefined;
                    setDiary(undefined);
                    setRetry((n) => n + 1);
                  }
                },
              }
            : undefined
        }
        vision={{
          classify: recognise,
          pick: pickPlate,
          browse: Platform.OS === "android" ? browsePlate : undefined,
          thumbnail,
        }}
        camera={NativeCamera}
        lookUp={openFoodFacts(fetch)}
        reminders={reminders}
        appearance={appearance}
        diary={diary.diary}
        book={diary}
        uuid={randomUUID}
        onReset={(completed) => {
          try {
            if (!diary.label) diary.login?.signOut?.();
          } catch {
            completed = false;
          }
          // Nothing is left to add to, so nothing should ask.
          if (completed) reminders?.save(noReminders);
          setProblem(completed ? undefined : "reset");
          opening = undefined;
          setDiary(undefined);
          if (completed) setRetry((n) => n + 1);
        }}
      />
    );
  return (
    <View style={[styles.page, styles.body, { justifyContent: "center" }]}>
      <View style={{ alignSelf: "center" }}>
        <AppIcon size={88} />
      </View>
      {problem ? (
        <>
          <Text style={styles.title}>{problems[problem].title}</Text>
          <Text accessibilityRole="alert" style={styles.text}>
            {problems[problem].text}
          </Text>
          {problem !== "reset" && (
            <Text style={styles.text}>
              Don’t uninstall the app or clear its data. That would erase the
              diary.
            </Text>
          )}
          <Text style={styles.note}>
            Error: {problem}. Version {version}.
          </Text>
          <Action
            title="Retry"
            onPress={() => {
              setProblem(undefined);
              setRetry(retry + 1);
            }}
          />
        </>
      ) : (
        <ActivityIndicator />
      )}
    </View>
  );
}
