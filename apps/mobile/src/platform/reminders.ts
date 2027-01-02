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
  recorded(
    day: string,
    times: Partial<Record<MealTime, number>>,
  ): Partial<Record<MealTime, number>>;
  postpone(meal: MealTime, minute: number): void;
  waiting(): { meal: MealTime; minute: number }[];
  came(): Partial<Record<MealTime, number>>;
  sent(): Partial<Record<MealTime, number>>;
  openSettings(): void;
  takeTap(): string | null;
  clearTap(): void;
  clock(minute: number): string;
  pickTime(minute: number, title: string): Promise<number | null>;
  addListener(
    event: "onTap" | "onChange",
    answer: () => void,
  ): { remove(): void };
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
      pickTime: (minute, title) => engine.pickTime(minute, title),
      clock: (minute) => engine.clock(minute),
      recorded: (day, times) => engine.recorded(day, times),
      waiting: () => engine.waiting(),
      came: () => engine.came(),
      sent: () => engine.sent(),
      postpone: (meal, minute) => engine.postpone(meal, minute),
      takeTap: () => engine.takeTap(),
      clearTap: () => engine.clearTap(),
      onTap(answer) {
        const listener = engine.addListener("onTap", answer);
        return () => listener.remove();
      },
      onChange(answer) {
        const listener = engine.addListener("onChange", answer);
        return () => listener.remove();
      },
    }
  : undefined;
