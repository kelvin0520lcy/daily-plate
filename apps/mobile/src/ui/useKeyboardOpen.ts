import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

/** While typing, bars at the bottom make room for what is being typed. */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const listeners = [
      Keyboard.addListener("keyboardDidShow", () => setOpen(true)),
      Keyboard.addListener("keyboardDidHide", () => setOpen(false)),
    ];
    return () => listeners.forEach((l) => l.remove());
  }, []);
  return open;
}
