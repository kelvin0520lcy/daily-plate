import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Pressable, Text, View } from "react-native";
import { Icon } from "./art";
import { Action, color, styles as s } from "./controls";
import { useKeyboardOpen } from "./useKeyboardOpen";

/** Something the app assumed, shown beside the action and open to change. */
type Assumption = { title: string; value: string };
type Bar = {
  title: string;
  summary?: string;
  assumed: Assumption[];
  disabled: boolean;
};
type Slot = {
  show: (bar: Bar | undefined, press: (assumed?: number) => void) => void;
};
// A double tap must not also press the action that replaces the first one.
const settle = 500;
const SlotContext = createContext<Slot | undefined>(undefined);

function Assumed({
  title,
  value,
  onPress,
}: Assumption & { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title + ", " + value}
      accessibilityHint="Opens it to change."
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 50,
        paddingVertical: 6,
        paddingLeft: 16,
        paddingRight: 12,
        borderRadius: 25,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: pressed ? color.pressed : color.soft,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.15}
          style={[s.note, { fontSize: 13, lineHeight: 17 }]}
        >
          {title}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.3}
          style={[s.number, { fontSize: 16, lineHeight: 21 }]}
        >
          {value}
        </Text>
      </View>
      <Icon name="Pen" tint={color.green} size={18} />
    </Pressable>
  );
}

/** Holds the action that a screen inside `children` pins below its content. */
export function ActionBarHost({
  children,
}: {
  children: (bar: ReactNode) => ReactNode;
}) {
  const [bar, setBar] = useState<Bar>();
  const typing = useKeyboardOpen();
  const press = useRef<(assumed?: number) => void>(() => {});
  const current = useRef<string | undefined>(undefined);
  const swapped = useRef(0);
  const slot = useMemo<Slot>(
    () => ({
      show(next, run) {
        press.current = run;
        if (next && current.current && next.title !== current.current)
          swapped.current = Date.now();
        if (next) current.current = next.title;
        setBar(next);
      },
    }),
    [],
  );
  return (
    <SlotContext.Provider value={slot}>
      {children(
        bar && (
          <View style={[s.body, { gap: 6, paddingVertical: 10 }]}>
            {!!bar.summary && (
              <Text style={[s.label, { textAlign: "center" }]}>
                {bar.summary}
              </Text>
            )}
            {bar.assumed.length > 0 && !typing && (
              <View style={{ flexDirection: "row", gap: 8 }}>
                {bar.assumed.map((fact, i) => (
                  <Assumed key={i} {...fact} onPress={() => press.current(i)} />
                ))}
              </View>
            )}
            <Action
              title={bar.title}
              disabled={bar.disabled}
              onPress={() => {
                if (Date.now() - swapped.current >= settle) press.current();
              }}
            />
          </View>
        ),
      )}
    </SlotContext.Provider>
  );
}

const none: never[] = [];

/** Pinned by the nearest host, or shown in place when there is none. */
export function PinnedAction({
  title,
  summary,
  disabled = false,
  onPress,
  assumed = none,
}: {
  title: string;
  summary?: string;
  assumed?: (Assumption & { change: () => void })[];
  disabled?: boolean;
  onPress: () => void;
}) {
  const slot = useContext(SlotContext);
  const press = (i?: number) =>
    i === undefined ? onPress() : assumed[i]?.change();
  const latest = useRef(press);
  useEffect(() => {
    latest.current = press;
  });
  // As text, so that an equal list on the next redraw changes nothing.
  const facts = JSON.stringify(
    assumed.map(({ title, value }) => ({ title, value })),
  );
  useEffect(() => {
    slot?.show(
      {
        title,
        summary,
        assumed: JSON.parse(facts) as Assumption[],
        disabled,
      },
      (i) => latest.current(i),
    );
  }, [slot, title, summary, facts, disabled]);
  useEffect(() => () => slot?.show(undefined, () => {}), [slot]);
  return slot ? null : (
    <Action title={title} disabled={disabled} onPress={onPress} />
  );
}
