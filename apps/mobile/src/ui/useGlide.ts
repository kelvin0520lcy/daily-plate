import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

/** Whether the phone asks for less motion. Starts false until it answers. */
export function useStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    const change = (value: boolean) => {
      if (live) setStill(value);
    };
    AccessibilityInfo.isReduceMotionEnabled().then(change, () => {});
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      change,
    );
    return () => {
      live = false;
      listener?.remove();
    };
  }, []);
  return still;
}

/** Follows `value` smoothly from where it is now. Used for small state changes. */
export function useGlide(value: number, duration = 220, native = false) {
  const still = useStill();
  const [progress] = useState(() => new Animated.Value(value));
  const placed = useRef(false);
  useEffect(() => {
    if (!placed.current) {
      placed.current = true;
      return;
    }
    if (still) {
      progress.setValue(value);
      return;
    }
    const motion = Animated.timing(progress, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    });
    motion.start();
    return () => motion.stop();
  }, [duration, native, progress, still, value]);
  return progress;
}
