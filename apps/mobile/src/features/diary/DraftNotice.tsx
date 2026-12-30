import { Text, View } from "react-native";
import { Action, styles as s } from "../../ui/controls";

export function DraftNotice({
  day,
  resume,
  discard,
}: {
  day: string;
  resume: () => void;
  discard: () => void;
}) {
  return (
    <View style={s.card}>
      <Text style={s.label}>Unfinished meal · {day}</Text>
      <Text style={s.note}>
        Available in this session for up to 30 minutes. A new edit replaces it.
      </Text>
      <View style={s.row}>
        <Action title="Resume draft" onPress={resume} />
        <Action title="Discard draft" kind="light" onPress={discard} />
      </View>
    </View>
  );
}
