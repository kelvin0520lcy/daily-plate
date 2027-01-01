import { cloudFor } from "./sync/cloud";
import type { Login } from "../features/capture/model";
import { reviewDevice } from "./backup/recovery";
import * as SQLite from "expo-sqlite";
import { File } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { getRandomBytesAsync } from "expo-crypto";
import { getKey, unlock } from "./storage/encryption";
import { migrate, repository } from "./storage/database";
import { step } from "./storage/failure";

import { library, personStore, profileStore, targets } from "./storage/records";
import { archive } from "./backup/files";
import { profiles, locationFor, type Profile } from "./account/profiles";

const sessionSlot = "daily-plate.scan.refresh.v1";
export const scanVault = {
  read: () => SecureStore.getItem(sessionSlot),
  write: (value: string) =>
    SecureStore.setItem(sessionSlot, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
};
const activeSlot = "daily-plate.account.v1";
export const accounts = profiles({
  read: () => SecureStore.getItem(activeSlot),
  write: (value) =>
    SecureStore.setItem(activeSlot, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
});
export async function openDiary(profile?: Profile, entering = false) {
  const { name, slot } = locationFor(profile?.id);
  const file = new File(
    "file://" + SQLite.defaultDatabaseDirectory + "/" + name,
  );
  const exists = file.exists;
  if (!exists && !profile) scanVault.write("");
  if (!exists && profile && !entering) {
    // A keychain item may outlive the iOS app container.
    accounts.clear();
    throw Error("Account file unavailable");
  }
  const bytes = exists ? null : await getRandomBytesAsync(32);
  const key = await getKey(exists, {
    read: () => SecureStore.getItemAsync(slot),
    generate: () =>
      Array.from(bytes!, (b) => b.toString(16).padStart(2, "0")).join(""),
    store: (key) =>
      SecureStore.setItemAsync(slot, key, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      }),
  });
  const db = step("unreadable", () =>
    SQLite.openDatabaseSync(name, { useNewConnection: true }),
  );
  try {
    step("unreadable", () => unlock(db, key));
    step("update", () => migrate(db));
    return {
      label: profile?.label,
      cloudFor: (key: string, login: Login) =>
        profile ? cloudFor(db, accounts.vault(profile), key, login) : undefined,
      review: profile
        ? (signal: AbortSignal) =>
            withDevice(profile, signal, (source) => {
              const plan = reviewDevice(source, db);
              return {
                ...plan,
                apply: (signal: AbortSignal) =>
                  withDevice(profile, signal, plan.apply),
              };
            })
        : undefined,
      vault: profile ? accounts.vault(profile) : scanVault,
      close: () => db.closeSync(),
      diary: repository(db),
      library: library(db),
      goals: targets(db),
      profile: profileStore(db),
      person: personStore(db),
      archive: archive(db, async () => {
        try {
          if (profile) accounts.clear();
          else scanVault.write("");
        } finally {
          db.closeSync();
        }
        SQLite.deleteDatabaseSync(name);
        await SecureStore.deleteItemAsync(slot);
      }),
    };
  } catch (error) {
    db.closeSync();
    throw error;
  }
}

// Read only the shared diary. A missing file or unavailable key must never be replaced.
async function withDevice<T>(
  profile: Profile,
  signal: AbortSignal,
  read: (db: SQLite.SQLiteDatabase) => T,
) {
  const { name, slot } = locationFor();
  const key = await SecureStore.getItemAsync(slot);
  if (
    signal.aborted ||
    !key ||
    !new File("file://" + SQLite.defaultDatabaseDirectory + "/" + name).exists
  )
    throw Error("Device diary unavailable");
  accounts.vault(profile).read();
  const source = SQLite.openDatabaseSync(name, { useNewConnection: true });
  try {
    unlock(source, key);
    source.execSync("PRAGMA query_only=ON");
    return read(source);
  } finally {
    source.closeSync();
  }
}
