import { exportName } from "./exportName";
import { Directory, File, FileMode } from "expo-file-system";
import {
  CryptoDigestAlgorithm,
  digest,
  digestStringAsync,
  randomUUID,
} from "expo-crypto";
import { openDatabaseSync } from "expo-sqlite";
import { requireOptionalNativeModule } from "expo-modules-core";
import type { SecureArchive } from "../../book";
import { type Connection, migrate } from "../storage/database";
import { clearInbox } from "../storage/photos";
import {
  isLarge,
  readLarge,
  writeLarge,
  type Codec,
  type Reader,
} from "./large";
import { generation, maxPlaintext, previewRestore, snapshot } from "./portable";

export const cipher = requireOptionalNativeModule<Codec>("PlateBackup");
export const hash = (text: string) =>
  digestStringAsync(CryptoDigestAlgorithm.SHA256, text);
const limit = maxPlaintext + 52;

async function checksum(bytes: Uint8Array) {
  const result = await digest(
    CryptoDigestAlgorithm.SHA256,
    bytes as Uint8Array<ArrayBuffer>,
  );
  return new Uint8Array(result).join();
}
function sliced(bytes: Uint8Array): Reader {
  let at = 0;
  return {
    size: bytes.length,
    next: async (length) => bytes.slice(at, (at += length)),
  };
}
/** Read a large file in pieces, or at once if its provider can't do that. */
async function withReader<T>(file: File, use: (r: Reader) => Promise<T>) {
  let handle: ReturnType<File["open"]> | undefined;
  try {
    handle = file.open(FileMode.ReadOnly);
    if (handle.size !== file.size) throw Error("Not seekable");
  } catch {
    handle?.close();
    return use(sliced(await file.bytes()));
  }
  const source = handle;
  try {
    return await use({
      size: file.size,
      next: (length) => source.readBytes(length),
    });
  } finally {
    source.close();
  }
}
async function newFile(write: (file: File) => Promise<void>) {
  const directory = await Directory.pickDirectoryAsync();
  const file = directory.createFile(
    exportName("plate"),
    "application/octet-stream",
  );
  try {
    await write(file);
  } catch {
    // Only remove the file just created by this export.
    try {
      file.delete();
    } catch {
      /* The provider may no longer grant access. */
    }
    throw Error("Export incomplete");
  }
}
/** Undefined when the diary needs the large format. */
function single(db: Connection) {
  try {
    return snapshot(db);
  } catch (error) {
    if (error instanceof Error && error.message === "Backup too large") return;
    throw error;
  }
}

export function secureFiles(db: Connection): SecureArchive | undefined {
  const codec = cipher;
  if (!codec) return;
  async function saveLarge(password: string) {
    await newFile(async (file) => {
      const pieces: { length: number; sum: string }[] = [];
      const output = file.open(FileMode.Truncate);
      try {
        await writeLarge(db, codec!, password, hash, randomUUID, async (b) => {
          pieces.push({ length: b.length, sum: await checksum(b) });
          await output.writeBytes(b as Uint8Array<ArrayBuffer>);
        });
      } finally {
        output.close();
      }
      await withReader(file, async (saved) => {
        if (saved.size !== pieces.reduce((n, p) => n + p.length, 0))
          throw Error("Incomplete write");
        for (const { length, sum } of pieces)
          if ((await checksum(await saved.next(length))) !== sum)
            throw Error("File verification failed");
      });
    });
  }
  return {
    async save(password) {
      const text = single(db);
      if (text === undefined) return saveLarge(password);
      const encrypted = await codec.seal(text, password);
      if (encrypted.length < 53 || encrypted.length > limit)
        throw Error("Invalid archive size");
      await newFile(async (file) => {
        await file.write(encrypted);
        if (file.size !== encrypted.length) throw Error("Incomplete write");
        const bytes = await file.bytes();
        if (
          bytes.length !== encrypted.length ||
          !bytes.every((v, i) => v === encrypted[i])
        )
          throw Error("File verification failed");
      });
    },
    async pick() {
      const selected = await File.pickFileAsync({});
      if (selected.canceled) return null;
      const file = selected.result;
      if (file.size < 53) throw Error("Invalid file size");
      // Small files are read now, so the source can't change before unlocking.
      const bytes = file.size > limit ? undefined : await file.bytes();
      if (bytes && bytes.length !== file.size) throw Error("Invalid file");
      if (!bytes)
        await withReader(file, async (r) => {
          if (!isLarge(await r.next(8))) throw Error("Invalid file");
        });
      clearInbox(db);
      const start = generation(db);
      return {
        async unlock(password) {
          if (generation(db) !== start) throw Error("Diary changed");
          const scratch = openDatabaseSync(":memory:", {
            useNewConnection: true,
          });
          try {
            scratch.execSync("PRAGMA temp_store=MEMORY");
            migrate(scratch);
            const large = (r: Reader) =>
              readLarge(db, scratch, codec, password, hash, r);
            if (!bytes) return await withReader(file, large);
            if (isLarge(bytes)) return await large(sliced(bytes));
            const text = await codec.open(bytes, password);
            if (generation(db) !== start) throw Error("Diary changed");
            return previewRestore(db, scratch, text);
          } finally {
            scratch.closeSync();
          }
        },
      };
    },
  };
}
