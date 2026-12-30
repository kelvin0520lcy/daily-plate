import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Text, View } from "react-native";
import { Action, styles as s } from "./controls";

type Bar = { title: string; summary?: string; disabled: boolean };
type Slot = {
  show: (bar: Bar | undefined, press: () => void) => void;
};
const SlotContext = createContext<Slot | undefined>(undefined);

/** Holds the action that a screen inside `children` pins below its content. */
export function ActionBarHost({
  children,
}: {
  children: (bar: ReactNode) => ReactNode;
}) {
  const [bar, setBar] = useState<Bar>();
  const press = useRef<() => void>(() => {});
  const slot = useMemo<Slot>(
    () => ({
      show(next, run) {
        press.current = run;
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
            <Action
              title={bar.title}
              disabled={bar.disabled}
              onPress={() => press.current()}
            />
          </View>
        ),
      )}
    </SlotContext.Provider>
  );
}

/** Pinned by the nearest host, or shown in place when there is none. */
export function PinnedAction({
  title,
  summary,
  disabled = false,
  onPress,
}: {
  title: string;
  summary?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const slot = useContext(SlotContext);
  const latest = useRef(onPress);
  useEffect(() => {
    latest.current = onPress;
  });
  useEffect(() => {
    slot?.show({ title, summary, disabled }, () => latest.current());
  }, [slot, title, summary, disabled]);
  useEffect(() => () => slot?.show(undefined, () => {}), [slot]);
  return slot ? null : (
    <Action title={title} disabled={disabled} onPress={onPress} />
  );
}
