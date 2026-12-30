import { Text, View } from "react-native";
import { Action, styles as s } from "../../../ui/controls";
import { Toggle } from "../../../ui/Toggle";
import { photoNote } from "../estimation/photoNote";
import type { useMealAnalysis } from "./useMealAnalysis";

/** Notes and alternatives for the current estimate, plus the photo choice. */
export function EstimateOptions({
  analysis,
  studySelected,
  canKeepPhoto,
  keep,
  toggleKeep,
}: {
  analysis: ReturnType<typeof useMealAnalysis>;
  studySelected: boolean;
  canKeepPhoto: boolean;
  keep: boolean;
  toggleKeep: () => void;
}) {
  const {
    alternative,
    cloud,
    dishHint,
    guesses,
    original,
    portion,
    select,
    thumb,
    title,
  } = analysis;
  return (
    <>
      {!studySelected && !!portion && (
        <View style={{ gap: 4 }}>
          {cloud && <Text style={s.label}>From your photo</Text>}
          <Text style={s.note}>{photoNote(portion)}</Text>
        </View>
      )}
      {!studySelected && cloud && alternative && (
        <>
          <Text style={s.note}>
            {dishHint.trim()
              ? "Your dish name differs from the scan."
              : "Possible local dish."}{" "}
            Use a local serving in place of these ingredients?
          </Text>
          <Action
            kind="light"
            title={"Use " + alternative + " instead"}
            onPress={() => select(alternative)}
          />
        </>
      )}
      {!studySelected && original && (
        <Action
          kind="light"
          title="Use original photo estimate"
          onPress={analysis.restoreOriginal}
        />
      )}
      {!cloud && guesses.length > 0 && (
        <View style={s.row}>
          {guesses
            .filter((g) => g.name !== title)
            .map((g) => (
              <Action
                key={g.name}
                kind="light"
                title={g.name}
                onPress={() => select(g.name)}
              />
            ))}
        </View>
      )}
      {canKeepPhoto && (
        <>
          {thumb === null ? (
            <Text style={s.note}>Preparing photo…</Text>
          ) : thumb ? (
            <Toggle
              title="Keep photo with meal"
              on={keep}
              change={toggleKeep}
            />
          ) : (
            <Text style={s.note}>
              Photo unavailable. You can still log this meal.
            </Text>
          )}
        </>
      )}
    </>
  );
}
