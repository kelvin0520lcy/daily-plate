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
import { font } from "./theme";
import { useKeyboardOpen } from "./useKeyboardOpen";

/** Something the app assumed, shown beside the action and open to change. */
type Assumption = {
  title: string;
  value: string;
  /** Shows the title too, where the value alone could mean two things. */
  named?: boolean;
};
type Bar = {
  title: string;
  /** Beside what can be changed, such as "Not saved yet". */
  note?: string;
  /** Under the button. */
  after?: string;
  assumed: Assumption[];
  disabled: boolean;
  /** Another way out, beside the action. */
  other?: string;
};
type Slot = {
  show: (owner: object, bar: Bar, press: (part?: number) => void) => void;
  /** Does nothing once another action has taken the place. */
  clear: (owner: object) => void;
};
// A double tap must not also press the action that replaces the first one.
const settle = 500;
const SlotContext = createContext<Slot | undefined>(undefined);

function Assumed({
  title,
  value,
  named,
  onPress,
}: Assumption & { onPress: () => void }) {
  const about = value.startsWith("About ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title + ", " + value}
      accessibilityHint="Opens it to change."
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        flexShrink: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text
        maxFontSizeMultiplier={1.4}
        style={[s.text, { fontSize: 15, lineHeight: 21, flexShrink: 1 }]}
      >
        {named ? title + " " : about ? "About " : ""}
        <Text style={{ fontFamily: font.bold }}>
          {about && !named ? value.slice(6) : value}
        </Text>
      </Text>
      <Icon name="Pen" size={18} />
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
  const press = useRef<(part?: number) => void>(() => {});
  const holder = useRef<object>(undefined);
  const current = useRef<string | undefined>(undefined);
  const swapped = useRef(0);
  const slot = useMemo<Slot>(
    () => ({
      show(owner, next, run) {
        holder.current = owner;
        press.current = run;
        if (current.current && next.title !== current.current)
          swapped.current = Date.now();
        current.current = next.title;
        setBar(next);
      },
      clear(owner) {
        if (holder.current !== owner) return;
        press.current = () => {};
        setBar(undefined);
      },
    }),
    [],
  );
  return (
    <SlotContext.Provider value={slot}>
      {children(
        bar && (
          <View
            style={{
              borderTopWidth: 1,
              borderColor: color.line,
              backgroundColor: color.paper,
            }}
          >
            <View
              style={[s.body, { gap: 4, paddingTop: 2, paddingBottom: 10 }]}
            >
              {(bar.assumed.length > 0 || !!bar.note) && !typing ? (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    columnGap: 14,
                  }}
                >
                  {!!bar.note && <Text style={s.note}>{bar.note}</Text>}
                  {bar.assumed.map((fact, i) => (
                    <Assumed
                      key={i}
                      {...fact}
                      onPress={() => press.current(i)}
                    />
                  ))}
                </View>
              ) : (
                <View style={{ height: 6 }} />
              )}
              <View style={{ flexDirection: "row", gap: 10 }}>
                {!!bar.other && (
                  <View style={{ flex: 1 }}>
                    <Action
                      kind="light"
                      title={bar.other}
                      onPress={() => press.current(-1)}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Action
                    title={bar.title}
                    disabled={bar.disabled}
                    onPress={() => {
                      if (Date.now() - swapped.current >= settle)
                        press.current();
                    }}
                  />
                </View>
              </View>
              {!!bar.after && (
                <Text style={[s.note, { textAlign: "center", fontSize: 13 }]}>
                  {bar.after}
                </Text>
              )}
            </View>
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
  note,
  after,
  disabled = false,
  onPress,
  assumed = none,
  other,
}: {
  title: string;
  note?: string;
  after?: string;
  assumed?: (Assumption & { change: () => void })[];
  disabled?: boolean;
  /** Another way out, beside the action, such as Cancel. */
  other?: { title: string; onPress: () => void };
  onPress: () => void;
}) {
  const slot = useContext(SlotContext);
  const press = (i?: number) =>
    i === undefined
      ? onPress()
      : i < 0
        ? other?.onPress()
        : assumed[i]?.change();
  const latest = useRef(press);
  useEffect(() => {
    latest.current = press;
  });
  const [owner] = useState(() => ({}));
  const way = other?.title;
  // As text, so that an equal list on the next redraw changes nothing.
  const facts = JSON.stringify(
    assumed.map(({ title, value, named }) => ({ title, value, named })),
  );
  useEffect(() => {
    slot?.show(
      owner,
      {
        title,
        note,
        after,
        assumed: JSON.parse(facts) as Assumption[],
        disabled,
        other: way,
      },
      (i) => latest.current(i),
    );
  }, [slot, owner, title, note, after, facts, disabled, way]);
  useEffect(() => () => slot?.clear(owner), [slot, owner]);
  return slot ? null : (
    <>
      <Action title={title} disabled={disabled} onPress={onPress} />
      {other && (
        <Action kind="light" title={other.title} onPress={other.onPress} />
      )}
    </>
  );
}
