import { exportName } from "./exportName";
import { Directory, File } from "expo-file-system";
import { openDatabaseSync } from "expo-sqlite";
import { requireOptionalNativeModule } from "expo-modules-core";
import type { SecureArchive } from "../../book";
import { type Connection, migrate } from "../storage/database";
import { generation, maxPlaintext, previewRestore, snapshot } from "./portable";

interface BackupCipher {
  seal(data: string, password: string): Promise<Uint8Array>;
  open(bytes: Uint8Array, password: string): Promise<string>;
}
export const cipher = requireOptionalNativeModule<BackupCipher>("PlateBackup");
const limit = maxPlaintext + 52;

export function secureFiles(db: Connection): SecureArchive | undefined {
  const codec = cipher;
  if (!codec) return;
  return {
    async save(password) {
      const encrypted = await codec.seal(snapshot(db), password);
      if (encrypted.length < 53 || encrypted.length > limit)
        throw Error("Invalid archive size");
      const directory = await Directory.pickDirectoryAsync();
      const file = directory.createFile(
        exportName("plate"),
        "application/octet-stream",
      );
      try {
        await file.write(encrypted);
        if (file.size !== encrypted.length) throw Error("Incomplete write");
        const bytes = await file.bytes();
        if (
          bytes.length !== encrypted.length ||
          !bytes.every((v, i) => v === encrypted[i])
        )
          throw Error("File verification failed");
      } catch {
        // Only remove the file just created by this export.
        try {
          file.delete();
        } catch {
          /* The provider may no longer grant access. */
        }
        throw Error("Export incomplete");
      }
    },
    async pick() {
      const selected = await File.pickFileAsync({});
      if (selected.canceled) return null;
      const file = selected.result;
      if (file.size < 53 || file.size > limit) throw Error("Invalid file size");
      const bytes = await file.bytes();
      if (bytes.length !== file.size || bytes.length > limit)
        throw Error("Invalid file");
      const start = generation(db);
      return {
        async unlock(password) {
          const text = await codec.open(bytes, password);
          if (generation(db) !== start) throw Error("Diary changed");
          const scratch = openDatabaseSync(":memory:", {
            useNewConnection: true,
          });
          try {
            scratch.execSync("PRAGMA temp_store=MEMORY");
            migrate(scratch);
            return previewRestore(db, scratch, text);
          } finally {
            scratch.closeSync();
          }
        },
      };
    },
  };
}
