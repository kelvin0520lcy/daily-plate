import { useState } from "react";
import { Text, View } from "react-native";
import { characters, longestName, tidyName } from "@diary/core";
import type { PersonStore } from "../../book";
import { PinnedAction } from "../../ui/ActionBar";
import { Action, Field, styles as s } from "../../ui/controls";

/** Only the name, so that nobody has to pass the questions about their body. */
export function NameEditor({
  person,
  shared,
  touched,
  done,
}: {
  person: PersonStore;
  shared: boolean;
  touched: () => void;
  done: (message?: string) => void;
}) {
  const [called] = useState(() => person.name() ?? "");
  const [name, setName] = useState(called);
  const [failure, setFailure] = useState("");
  const count = characters(tidyName(name));
  const over = count > longestName;
  function save(value: string) {
    const next = tidyName(value);
    if (characters(next) > longestName) return;
    if (next === called) return done();
    try {
      person.rename(next);
    } catch {
      setFailure("Couldn’t save your name. Check available storage.");
      return;
    }
    done(next ? "Name saved" : "Name removed");
  }
  return (
    <>
      <View style={s.card}>
        <View style={s.row}>
          <Field
            asked={1}
            title="What should we call you?"
            value={name}
            // Only against a huge paste. The limit itself is explained below.
            longest={500}
            error={
              over
                ? `That is ${count} characters. Shorten it to ${longestName}.`
                : failure || undefined
            }
            submit={() => save(name)}
            change={(next) => {
              setName(next);
              setFailure("");
              touched();
            }}
          />
        </View>
        {!over && (
          <Text style={s.note}>
            {count > longestName - 10
              ? `${count} of ${longestName} characters`
              : `Up to ${longestName} characters. A nickname is fine.`}
          </Text>
        )}
        <Text style={s.note}>
          It stays on this phone, so backups and sync leave it out.
          {shared
            ? " This diary is shared, so anyone using this unlocked app can see it."
            : ""}
        </Text>
      </View>
      {/* On a small phone the keyboard would cover a button on the page. */}
      <PinnedAction
        title="Save name"
        disabled={over}
        onPress={() => save(name)}
      />
      {!!called && (
        <Action title="Remove name" kind="light" onPress={() => save("")} />
      )}
    </>
  );
}
