import { requireOptionalNativeModule } from "expo-modules-core";
import { PermissionsAndroid, Platform } from "react-native";
import {
  type MealTime,
  readSchedule,
  type Reminders,
} from "../features/reminders/model";

const engine = requireOptionalNativeModule<{
  read(): string | null;
  save(schedule: string): void;
  allowed(): boolean;
  recorded(day: string, times: Partial<Record<MealTime, number>>): void;
  waiting(): { meal: MealTime; minute: number }[];
  openSettings(): void;
  takeTap(): string | null;
  clock(minute: number): string;
  pickTime(minute: number): Promise<number | null>;
  addListener(event: "onTap", answer: () => void): { remove(): void };
}>("PlateReminders");

/** Missing on phones without the Android module, where Settings hides them. */
export const reminders: Reminders | undefined = engine
  ? {
      read: () => readSchedule(engine.read()),
      save: (schedule) => engine.save(JSON.stringify(schedule)),
      allowed: () => engine.allowed(),
      async allow() {
        if (Platform.OS === "android" && Number(Platform.Version) >= 33)
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS!,
          );
        return engine.allowed();
      },
      openPhoneSettings: () => engine.openSettings(),
      pickTime: (minute) => engine.pickTime(minute),
      clock: (minute) => engine.clock(minute),
      recorded: (day, times) => engine.recorded(day, times),
      waiting: () => engine.waiting(),
      takeTap: () => engine.takeTap(),
      onTap(answer) {
        const listener = engine.addListener("onTap", answer);
        return () => listener.remove();
      },
    }
  : undefined;
