import { useContext, type ReactNode } from "react";
import { KeyboardAvoidingView } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { styles as s } from "./controls";

/** Fills a safe area and shrinks above the keyboard on both platforms. */
export function KeyboardSpace({ children }: { children: ReactNode }) {
  // The view measures itself from the safe area, the keyboard from the screen.
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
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
