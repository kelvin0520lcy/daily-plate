import { type ReactNode, useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { onHeader } from "../../../ui/Header";
import { brand, font } from "../../../ui/theme";
import { useStill } from "../../../ui/useGlide";

/** A wavy ring, drawn from one turn to another. 300 units across. */
export function wave(from: number, to: number) {
  const steps = Math.max(2, Math.round((to - from) * 360));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const turn = (from + ((to - from) * i) / steps) * 2 * Math.PI;
    const r = 138 + 5 * Math.sin(20 * turn);
    return (
      (i ? "L" : "M") +
      (150 + r * Math.sin(turn)).toFixed(1) +
      " " +
      (150 - r * Math.cos(turn)).toFixed(1)
    );
  }).join("");
}

function Wave({
  size,
  parts,
  ink,
  weight,
}: {
  size: number;
  parts: [number, number][];
  ink: string;
  weight: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 300 300" accessible={false}>
      <Path
        d={parts.map(([from, to]) => wave(from, to)).join("")}
        fill="none"
        stroke={ink}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** The photo inside a wavy ring that turns while the scan runs. */
function PhotoRing({ photo, running }: { photo: string; running: boolean }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(300, width - 60, height * 0.42);
  const still = useStill();
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!running || still) return;
    const motion = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 2600,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    motion.start();
    return () => motion.stop();
  }, [running, still, turn]);
  const over = { position: "absolute" } as const;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {running ? (
        <>
          <View style={over}>
            <Wave size={size} parts={[[0, 1]]} ink={brand.veil} weight={6} />
          </View>
          <Animated.View
            style={[
              over,
              {
                transform: [
                  {
                    rotate: turn.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", "360deg"],
                    }),
                  },
                ],
              },
            ]}
          >
            <Wave size={size} parts={[[0, 0.36]]} ink={brand.yolk} weight={8} />
          </Animated.View>
        </>
      ) : (
        <View style={over}>
          <Wave
            size={size}
            parts={Array.from({ length: 12 }, (_, i): [number, number] => [
              i / 12 + 0.018,
              i / 12 + 0.068,
            ])}
            ink="rgba(255,255,255,0.3)"
            weight={7}
          />
        </View>
      )}
      <Image
        accessibilityLabel="Meal crop"
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={{
          width: size * 0.83,
          height: size * 0.83,
          borderRadius: size * 0.42,
        }}
      />
    </View>
  );
}

/** The whole screen while a photo is checked, and when a check gave nothing. */
export function ScanProgress({
  photo,
  running,
  title,
  text,
  children,
}: {
  photo: string;
  running: boolean;
  title: string;
  text: string;
  /** The buttons at the bottom. */
  children: ReactNode;
}) {
  return (
    <View
      style={{
        flexGrow: 1,
        backgroundColor: brand.green,
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingTop: 28,
        paddingBottom: 20,
        gap: 28,
      }}
    >
      <View style={{ alignItems: "center", gap: 10 }}>
        <PhotoRing photo={photo} running={running} />
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 18,
            fontFamily: font.display,
            fontSize: 28,
            lineHeight: 35,
            textAlign: "center",
            color: brand.white,
          }}
        >
          {title}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          accessibilityRole={running ? undefined : "alert"}
          style={[
            onHeader.text,
            {
              maxWidth: 320,
              lineHeight: 23,
              textAlign: "center",
              color: brand.soft,
            },
          ]}
        >
          {text}
        </Text>
      </View>
      <View style={{ width: "100%", maxWidth: 480, gap: 10 }}>{children}</View>
    </View>
  );
}
