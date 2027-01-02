import { useEffect, useReducer } from "react";
import { AppState } from "react-native";
import type { Reminders } from "./model";

/** The saved schedule, read again when a notification, this page or time changes it. */
export function useSchedule(reminders: Reminders) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(refresh, 30000);
    const listener = AppState.addEventListener("change", refresh);
    const stop = reminders.onChange(refresh);
    return () => {
      clearInterval(timer);
      listener.remove();
      stop();
    };
  }, [reminders]);
  return {
    schedule: reminders.read(),
    waiting: reminders.waiting(),
    came: reminders.came(),
    sent: reminders.sent(),
    save(next: Parameters<Reminders["save"]>[0]) {
      reminders.save(next);
      refresh();
    },
  };
}
