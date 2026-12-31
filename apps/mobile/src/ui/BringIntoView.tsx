import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ComponentRef,
  type ReactNode,
} from "react";
import { View } from "react-native";

type Target = ComponentRef<typeof View>;

/** Scrolls the current page until the given view is at the top. */
export const ScrollToContext = createContext<(target: Target) => void>(
  () => {},
);

/**
 * Moves its content to the top of the page once `when` turns true, so results
 * and questions never open behind the keyboard or the button at the bottom.
 * A number does so again each time it grows.
 */
export function BringIntoView({
  when,
  children,
}: {
  when: boolean | number;
  children: ReactNode;
}) {
  const scrollTo = useContext(ScrollToContext);
  const view = useRef<Target>(null);
  useEffect(() => {
    if (!when) return;
    // Wait for the content that has just opened to take its place.
    const frame = requestAnimationFrame(() => {
      if (view.current) scrollTo(view.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [when, scrollTo]);
  return (
    <View ref={view} collapsable={false} style={{ gap: 10 }}>
      {children}
    </View>
  );
}
