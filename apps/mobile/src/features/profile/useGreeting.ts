import { useLayoutEffect, useState } from "react";
import { AppState } from "react-native";
import type { PersonStore } from "../../book";
import { greetingDay, greetingFor } from "./greeting";

/** A greeting for the first look at Today each day. It ends when Today or the app is left. */
export function useGreeting(person: PersonStore, onToday: boolean) {
  const [greeting, setGreeting] = useState<string>();
  useLayoutEffect(() => {
    if (!onToday) return;
    function greet() {
      try {
        const now = new Date();
        const day = greetingDay(now);
        if (person.greeted() === day) return;
        const next = greetingFor(now, person.name());
        if (!next) return;
        person.greet(day);
        setGreeting(next);
      } catch {
        // The date is enough when the diary can't be read or written.
      }
    }
    greet();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") greet();
      else if (state === "background") setGreeting(undefined);
    });
    return () => {
      listener.remove();
      setGreeting(undefined);
    };
  }, [person, onToday]);
  return greeting;
}
