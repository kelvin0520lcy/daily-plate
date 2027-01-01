import { useEffect } from "react";
import { AppState, useColorScheme } from "react-native";
import { applyAppearance } from "../platform/appearance";

// Before anything is drawn, so that the other mode never flashes up.
applyAppearance();

/** Keeps the chosen mode, and redraws the caller when the mode changes. */
export function useAppearance() {
  useColorScheme();
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") applyAppearance();
    });
    return () => listener.remove();
  }, []);
}
