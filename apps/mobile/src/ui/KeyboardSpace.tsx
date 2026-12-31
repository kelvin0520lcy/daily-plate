import { useContext, useEffect, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { styles as s } from "./controls";

/** Fills a safe area and shrinks above the keyboard on both platforms. */
export function KeyboardSpace({ children }: { children: ReactNode }) {
  // The view measures itself from the safe area, the keyboard from the screen.
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  // Android's Back button closes the keyboard but leaves the cursor behind.
  // Without this, the next tap on a number would type into the middle of it.
  useEffect(() => {
    const closed = Keyboard.addListener("keyboardDidHide", Keyboard.dismiss);
    return () => closed.remove();
  }, []);
  return (
    <KeyboardAvoidingView
      style={s.page}
      behavior="padding"
      keyboardVerticalOffset={top}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
