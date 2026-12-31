import type { ReactNode } from "react";
import { Animated, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { brand, color } from "./theme";
import { useReveal } from "./useReveal";

const Arc = Animated.createAnimatedComponent(Circle);
const radius = 121;
const length = 2 * Math.PI * radius;

/**
 * A plate seen from above. Its yellow rim fills towards the goal. Past the
 * goal the rim is full, and a coral part shows how far over it is.
 */
export function Plate({
  share,
  size,
  children,
}: {
  /** Eaten over the goal. Undefined draws an empty plate. */
  share?: number;
  size: number;
  children: ReactNode;
}) {
  const over = Math.max(0, (share ?? 0) - 1);
  const filled = useReveal(Math.min(1, share ?? 0));
  const past = useReveal(Math.min(1, over));
  const arc = (stroke: string, progress: Animated.Value) => (
    <Arc
      cx={140}
      cy={140}
      r={radius}
      fill="none"
      stroke={stroke}
      strokeWidth={20}
      strokeLinecap="round"
      rotation={-90}
      origin="140,140"
      strokeDasharray={[length, length]}
      strokeDashoffset={progress.interpolate({
        inputRange: [0, 1],
        outputRange: [length, 0],
      })}
    />
  );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        boxShadow: "0 6px 12px rgba(3,20,14,0.38)",
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox="0 0 280 280"
        accessible={false}
        style={{ position: "absolute" }}
      >
        <Circle cx={140} cy={140} r={140} fill={color.plate} />
        <Circle
          cx={140}
          cy={140}
          r={radius}
          fill="none"
          stroke={color.rim}
          strokeWidth={20}
        />
        {!!share && arc(brand.yolk, filled)}
        {over > 0 && arc(brand.over, past)}
        <Circle
          cx={140}
          cy={140}
          r={104}
          fill={color.well}
          stroke={color.line}
          strokeWidth={2}
        />
      </Svg>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: size * 0.16,
        }}
      >
        {children}
      </View>
    </View>
  );
}

/** A small plate for one day of the week. Its yolk grows with the day. */
export function DayPlate({
  share,
  on,
  future,
  size = 32,
}: {
  /** Eaten over the goal, up to 1. */
  share: number;
  on: boolean;
  future: boolean;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      {future ? (
        <Circle
          cx={16}
          cy={16}
          r={14.5}
          fill="none"
          stroke="#5F8877"
          strokeWidth={1.3}
          strokeDasharray={[3, 3]}
        />
      ) : (
        <>
          <Circle cx={16} cy={16} r={16} fill={on ? "#FFFFFF" : color.day} />
          <Circle
            cx={16}
            cy={16}
            r={12}
            fill={on ? "#E3EAE5" : color.dayWell}
          />
          {share > 0 && (
            <Circle
              cx={16}
              cy={16}
              // By area, so that half a day looks like half a yolk.
              r={Math.max(3, 11 * Math.sqrt(Math.min(1, share)))}
              fill={brand.yolk}
            />
          )}
        </>
      )}
    </Svg>
  );
}
