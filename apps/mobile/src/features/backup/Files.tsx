import { Disclosure } from "../../ui/Disclosure";
import { Protected } from "./Protected";
import { useState, useRef } from "react";
import { Text, View } from "react-native";
import type { Archive, PendingRestore, LockedFile } from "../../book";
import { Action, Field, styles as s, color } from "../../ui/controls";

export function Files({
  archive,
  syncing,
  done,
  hasDraft,
  reset,
  lock,
}: {
  archive: Archive;
  syncing?: boolean;
  done: () => void;
  hasDraft?: boolean;
  reset: (completed: boolean) => void;
  lock: (busy: boolean) => void;
}) {
  const [secure, protect] = useState<{ file?: LockedFile }>();
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<PendingRestore>();
  const [clearing, setClearing] = useState(false);
  const [word, setWord] = useState("");
  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setMessage("");
    setBusy(true);
    lock(true);
    try {
      await action();
    } catch {
      setMessage(
        "Couldn’t complete this action. Check the file format, 5 MB limit, available space and folder access.",
      );
    } finally {
      working.current = false;
      setBusy(false);
      lock(false);
    }
  }
  if (secure && archive.secure)
    return (
      <Protected
        archive={archive.secure}
        file={secure.file}
        done={done}
        hasDraft={hasDraft}
        lock={lock}
        exit={(msg) => {
          protect(undefined);
          setMessage(msg);
        }}
      />
    );
  if (clearing)
    return (
      <>
        <Text style={s.title}>Erase diary?</Text>
        <Text style={s.text}>
          Only this diary’s meals, goals, profile, saved recipes, photos and key
          will be deleted. Export a backup first. Other diaries, accounts and
          exported files will remain.
        </Text>
        <View style={s.row}>
          <Field title="Type ERASE to confirm" value={word} change={setWord} />
        </View>
        <Action
          kind="danger"
          title="Erase current diary"
          disabled={busy || word !== "ERASE"}
          onPress={() =>
            run(async () => {
              try {
                await archive.reset();
              } catch {
                reset(false);
                return;
              }
              reset(true);
            })
          }
        />
        <Action
          kind="light"
          title="Keep diary"
          disabled={busy}
          onPress={() => {
            setWord("");
            setClearing(false);
          }}
        />
      </>
    );
  if (pending)
    return (
      <>
        <Text style={s.title}>Restore diary?</Text>
        <Text style={s.text}>
          This replaces all meals, saved orders and goals. Local meal photos
          will be deleted. Your profile stays unless the file contains one.
          Export your current diary first if you want to keep it.
        </Text>
        <View style={s.card}>
          <Text style={s.heading}>
            {pending.count} {pending.count === 1 ? "meal" : "meals"}
          </Text>
          <Text style={s.text}>
            {pending.orders} saved {pending.orders === 1 ? "order" : "orders"}{" "}
            and {pending.goals} goal{" "}
            {pending.goals === 1 ? "record" : "records"}
          </Text>
        </View>
        {hasDraft && (
          <Text style={s.note}>
            Your unfinished meal will be discarded if you replace this diary.
          </Text>
        )}
        <Action
          title="Replace diary"
          kind="danger"
          disabled={busy}
          onPress={() =>
            run(async () => {
              pending.apply();
              done();
            })
          }
        />
        <Action
          title="Keep current diary"
          kind="light"
          disabled={busy}
          onPress={() => setPending(undefined)}
        />
        {!!message && (
          <Text accessibilityRole="alert" style={{ color: color.red }}>
            {message}
          </Text>
        )}
      </>
    );
  const options = (
    <>
      <Text style={s.heading}>Unencrypted exports</Text>
      <Text style={s.text}>
        Exports are unencrypted and contain private information. Choose a folder
        you trust. Anyone with a JSON or CSV file can read its contents.
      </Text>
      <Text style={s.note}>
        JSON and CSV exclude photos and your profile. JSON includes your diary,
        private foods, saved versions and goals. CSV contains daily totals and
        coverage only. Only JSON can restore a diary from these two formats.
      </Text>
      {(["json", "csv"] as const).map((format) => (
        <Action
          key={format}
          title={
            format === "json" ? "Export JSON backup" : "Export CSV summary"
          }
          disabled={busy}
          onPress={() =>
            run(async () => {
              if (await archive.exportFile(format))
                setMessage(
                  "Saved and verified the " + format.toUpperCase() + " file.",
                );
            })
          }
        />
      ))}
      <Action
        title="Restore from JSON"
        disabled={busy || syncing}
        kind="light"
        onPress={() =>
          run(async () => {
            const next = await archive.pick();
            if (next) setPending(next);
          })
        }
      />
      <Action
        title="Reset local data"
        disabled={busy}
        kind="danger"
        onPress={() => setClearing(true)}
      />
    </>
  );
  return (
    <>
      <Text style={s.title}>Your data</Text>
      {archive.secure ? (
        <>
          <Text style={s.text}>
            Save meals, favourites, goals, photos and your profile to an
            encrypted .plate file before changing phones. Up to 16 MB including
            5 MB of records.
          </Text>
          <Action
            title="Create encrypted backup"
            disabled={busy}
            onPress={() => protect({})}
          />
          {syncing && (
            <Text style={s.note}>
              Turn off Cloud sync on this phone before restoring a file. A local
              reset leaves your cloud copy intact.
            </Text>
          )}
          <Action
            title="Restore encrypted backup"
            kind="light"
            disabled={busy || syncing}
            onPress={() =>
              run(async () => {
                try {
                  const file = await archive.secure!.pick();
                  if (file) protect({ file });
                } catch {
                  setMessage(
                    "Couldn’t open this file. Choose a Daily Plate encrypted backup up to 16 MB.",
                  );
                }
              })
            }
          />
        </>
      ) : (
        <Text style={s.note}>
          Install a current native build for encrypted backups.
        </Text>
      )}
      <Text accessibilityLiveRegion="polite" style={s.note}>
        {busy ? "Working…" : message}
      </Text>
      {archive.secure ? (
        <Disclosure title="More data options">{options}</Disclosure>
      ) : (
        options
      )}
    </>
  );
}
