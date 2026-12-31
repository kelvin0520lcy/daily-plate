import { requireOptionalNativeModule } from "expo-modules-core";
import { Linking, PermissionsAndroid, Platform } from "react-native";
import { readPlan, type Reminders } from "../features/reminders/model";

const engine = requireOptionalNativeModule<{
  read(): string | null;
  save(plan: string): void;
  allowed(): boolean;
  logged(at: number): void;
  takeTap(): boolean;
  clock(minute: number): string;
  pickTime(minute: number): Promise<number | null>;
  addListener(event: "onTap", answer: () => void): { remove(): void };
}>("PlateReminders");

/** Missing on phones without the Android module, where Settings hides them. */
export const reminders: Reminders | undefined = engine
  ? {
      read: () => readPlan(engine.read()),
      save: (plan) => engine.save(JSON.stringify(plan)),
      allowed: () => engine.allowed(),
      async allow() {
        if (Platform.OS === "android" && Number(Platform.Version) >= 33)
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS!,
          );
        return engine.allowed();
      },
      openPhoneSettings: () => void Linking.openSettings(),
      pickTime: (minute) => engine.pickTime(minute),
      clock: (minute) => engine.clock(minute),
      logged: (at) => engine.logged(at),
      takeTap: () => engine.takeTap(),
      onTap(answer) {
        const listener = engine.addListener("onTap", answer);
        return () => listener.remove();
      },
    }
  : undefined;
