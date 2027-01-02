import { useEffect, useRef, useState } from "react";
import { AppState, View, Text, TextInput } from "react-native";
import type { LockedFile, PortablePreview, SecureArchive } from "../../book";
import { Action, styles as s, color } from "../../ui/controls";

function Secret({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={s.field}
        accessibilityLabel={label}
        secureTextEntry
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        importantForAutofill="no"
        maxLength={128}
        value={value}
        onChangeText={change}
      />
    </View>
  );
}
export function Protected({
  archive,
  file,
  exit,
  done,
  hasDraft,
  lock,
}: {
  archive: SecureArchive;
  file?: LockedFile;
  exit: (message: string) => void;
  done: () => void;
  hasDraft?: boolean;
  lock: (value: boolean) => void;
}) {
  const [password, setPassword] = useState("");
  const [again, repeat] = useState("");
  const [message, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, show] = useState<PortablePreview>();
  const active = useRef(false);
  const generation = useRef(0);
  const pending = useRef<PortablePreview | undefined>(undefined);
  function clear() {
    setPassword("");
    repeat("");
  }
  useEffect(() => {
    const invalidate = () => {
      generation.current++;
      pending.current?.discard();
      pending.current = undefined;
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") return;
      invalidate();
      clear();
      show(undefined);
    });
    return () => {
      sub.remove();
      invalidate();
    };
  }, []);
  async function proceed() {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    lock(true);
    notify("");
    const intent = generation.current;
    clear();
    try {
      if (!file) {
        await archive.save(password);
        exit("Encrypted backup saved and verified.");
      } else {
        const next = await file.unlock(password);
        if (intent !== generation.current) {
          next.discard();
          return;
        }
        pending.current = next;
        show(next);
      }
    } catch {
      notify(
        file
          ? "Couldn’t unlock this backup. Check the passphrase and file. If the backup is from a newer version of Daily Plate, update the app first. Your diary is unchanged."
          : "Backup not saved. Check folder access, file size and space. Discard any incomplete new file.",
      );
    } finally {
      active.current = false;
      setBusy(false);
      lock(false);
    }
  }
  if (preview)
    return (
      <>
        <Text style={s.title}>Restore diary?</Text>
        <View style={s.card}>
          {preview.current && (
            <Text style={s.note}>
              On this device: {preview.current.count}{" "}
              {preview.current.count === 1 ? "meal" : "meals"}
              {preview.current.first
                ? ", " + preview.current.first + " to " + preview.current.last
                : ""}
            </Text>
          )}
          <Text style={s.kicker}>Incoming backup</Text>
          <Text style={s.heading}>
            {preview.count} {preview.count === 1 ? "meal" : "meals"} and{" "}
            {preview.photos} {preview.photos === 1 ? "photo" : "photos"}
          </Text>
          {!!preview.from && (
            <Text style={s.text}>
              {preview.from} to {preview.to}
            </Text>
          )}
          <Text style={s.text}>
            {preview.orders} saved {preview.orders === 1 ? "order" : "orders"}{" "}
            and {preview.goals} goal{" "}
            {preview.goals === 1 ? "record" : "records"}
            {preview.profile ? ", and your profile" : ""}
          </Text>
        </View>
        <Text style={s.text}>
          Replace all current meals, photos, orders and goals with this backup?
          Changes since the backup will be lost.
          {preview.profile
            ? " Your profile will be replaced too."
            : " Your current profile stays."}
        </Text>
        {hasDraft && (
          <Text style={s.note}>
            Your unfinished meal will be discarded if you replace this diary.
          </Text>
        )}
        <Action
          kind="danger"
          title="Replace diary"
          onPress={() => {
            if (pending.current !== preview) return;
            pending.current = undefined;
            try {
              preview.apply();
            } catch {
              exit(
                "Restore failed or expired. Reopen the diary and verify it before retrying.",
              );
              return;
            }
            done();
          }}
        />
        <Action
          kind="light"
          title="Keep current diary"
          onPress={() => exit("")}
        />
      </>
    );
  const valid = password.trim().length >= 12 && (file || password === again);
  return (
    <>
      <Text style={s.title}>
        {file ? "Unlock backup" : "Protect your diary"}
      </Text>
      <Text style={s.text}>
        {file
          ? "Enter the passphrase used when creating this file. You can check the contents before replacing your diary."
          : "Choose a separate passphrase of at least 12 characters. Save it in your password manager. If you lose it, signing in cannot recover the backup."}
      </Text>
      {!busy && (
        <>
          <Secret
            label="Backup passphrase"
            value={password}
            change={setPassword}
          />
          {!file && (
            <Secret label="Repeat passphrase" value={again} change={repeat} />
          )}
          {!!again && password !== again && (
            <Text style={s.note}>Passphrases must match.</Text>
          )}
        </>
      )}
      {busy && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {file ? "Checking backup…" : "Preparing backup…"}
        </Text>
      )}
      {!!message && (
        <Text accessibilityRole="alert" style={[s.note, { color: color.red }]}>
          {message}
        </Text>
      )}
      <Action
        title={file ? "Unlock backup" : "Choose backup folder"}
        disabled={busy || !valid}
        onPress={proceed}
      />
      <Action
        kind="light"
        disabled={busy}
        title="Back to backups"
        onPress={() => exit("")}
      />
    </>
  );
}
