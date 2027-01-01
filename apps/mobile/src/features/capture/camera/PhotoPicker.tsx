import { Text, TextInput, View } from "react-native";
import { Action, color, styles as s } from "../../../ui/controls";
import { brand } from "../../../ui/theme";
import type { Camera } from "../model";
import type { Vision } from "./useMealAnalysis";

export function PhotoPicker({
  camera: Lens,
  vision,
  scanning,
  dishHint,
  validHint,
  message,
  changeDishHint,
  capture,
  choosePhoto,
  manual,
}: {
  camera?: Camera;
  vision?: Vision;
  scanning: boolean;
  dishHint: string;
  validHint: boolean;
  message: string;
  changeDishHint: (text: string) => void;
  capture: (photo: string) => void;
  choosePhoto: (source: "pick" | "browse") => void;
  manual: () => void;
}) {
  return (
    <>
      {scanning && (
        <Text style={s.note}>
          GPT analysis is on. Photos and dish names go to OpenAI via Supabase.
          Keep faces out of frame. Turn off GPT analysis in Settings. Encrypted
          sync is separate.
        </Text>
      )}
      <TextInput
        style={s.field}
        accessibilityLabel="Dish name (optional)"
        placeholder="Auto-detect or type a dish name"
        placeholderTextColor={color.muted}
        value={dishHint}
        maxLength={80}
        onChangeText={changeDishHint}
      />
      {!validHint && (
        <Text style={s.note}>
          Use a simple food name without special symbols or clear for
          auto-detection.
        </Text>
      )}
      {Lens && validHint && (
        <View
          style={{
            padding: 12,
            gap: 10,
            backgroundColor: brand.green,
            borderRadius: 14,
            overflow: "hidden",
          }}
        >
          <Lens photo={capture} />
        </View>
      )}
      {validHint && (vision?.pick || vision?.browse) && (
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {vision.pick && (
            <View style={{ flexGrow: 1 }}>
              <Action
                title="Choose meal photo"
                kind="light"
                onPress={() => choosePhoto("pick")}
              />
            </View>
          )}
          {vision.browse && (
            <View style={{ flexGrow: 1 }}>
              <Action
                title="Browse files"
                kind="light"
                onPress={() => choosePhoto("browse")}
              />
            </View>
          )}
        </View>
      )}
      {!!message && <Text style={s.note}>{message}</Text>}
      <Action title="Enter manually" kind="light" onPress={manual} />
    </>
  );
}
