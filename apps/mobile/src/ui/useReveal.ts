import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

// Animate to a new value, or jump there when the phone asks for less motion.
export function useReveal(value: number) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let live = true;
    let motion: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (reduced) => {
        if (!live) return;
        if (reduced) {
          progress.setValue(value);
          return;
        }
        motion = Animated.timing(progress, {
          toValue: value,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        });
        motion.start();
      },
      () => {
        if (live) progress.setValue(value);
      },
    );
    return () => {
      live = false;
      motion?.stop();
    };
  }, [progress, value]);
  return progress;
}
