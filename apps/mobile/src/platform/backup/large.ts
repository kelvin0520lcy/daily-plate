import { z } from "zod";
import { transaction, type Connection } from "../storage/database";
import { clearInbox, fingerprint, stage, type Hash } from "../storage/photos";
import { keepProfile, replaceRecords } from "./backup";
import { bundleSchema, covers, pack, readBundle, writeBundle } from "./bundles";
import { applyOutline, digestsIn, outline, parseOutline } from "./outline";
import { generation, maxPlaintext, summary } from "./portable";

/*
 * Backups past the single-message limit. The file is DPLATE03, then sealed
 * DPLATE02 messages, each after its length as four big-endian bytes. The first
 * holds the records and lists the photo bundles that follow it in order.
 */
export interface Codec {
  seal(data: string, password: string): Promise<Uint8Array>;
  open(bytes: Uint8Array, password: string): Promise<string>;
}
export interface Reader {
  size: number;
  /** Reads onwards from the last read. */
  next(length: number): Promise<Uint8Array>;
}
const magic = new TextEncoder().encode("DPLATE03");
const bundleTarget = 8_000_000;
const maxMessage = maxPlaintext + 52;
const head = z.strictObject({
  format: z.literal(3),
  id: z.uuid(),
  data: z.unknown(),
  bundles: z.array(bundleSchema),
});
export const isLarge = (bytes: Uint8Array) =>
  magic.every((v, i) => bytes[i] === v);

function framed(message: Uint8Array) {
  const bytes = new Uint8Array(message.length + 4);
  new DataView(bytes.buffer).setUint32(0, message.length);
  bytes.set(message, 4);
  return bytes;
}
/** Hand over the file piece by piece, so only one bundle is in memory. */
export async function writeLarge(
  db: Connection,
  codec: Codec,
  password: string,
  hash: Hash,
  newId: () => string,
  write: (bytes: Uint8Array) => Promise<void>,
) {
  await fingerprint(db, hash);
  const data = outline(db),
    id = newId();
  const { bundles } = pack(db, digestsIn(data), [], bundleTarget, newId);
  const text = JSON.stringify({ format: 3, id, data, bundles });
  if (new TextEncoder().encode(text).length > maxPlaintext)
    throw Error("Backup too large");
  await write(magic);
  await write(framed(await codec.seal(text, password)));
  // Photos are looked up by digest. One deleted meanwhile fails the backup.
  for (const bundle of bundles)
    await write(
      framed(await codec.seal(writeBundle(db, bundle, id), password)),
    );
}
export async function readLarge(
  db: Connection,
  scratch: Connection,
  codec: Codec,
  password: string,
  hash: Hash,
  file: Reader,
) {
  let left = file.size;
  async function take(length: number) {
    const bytes = await file.next(length);
    if (bytes.length !== length) throw Error("Incomplete backup");
    left -= length;
    return bytes;
  }
  async function message() {
    const bytes = await take(4);
    const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
    if (length < 53 || length > maxMessage || length > left)
      throw Error("Invalid backup");
    return codec.open(await take(length), password);
  }
  if (!isLarge(await take(magic.length))) throw Error("Invalid backup");
  const { id, data, bundles } = head.parse(JSON.parse(await message()));
  const target = parseOutline(data);
  if (!covers(bundles, digestsIn(target))) throw Error("Missing photos");
  transaction(scratch, () => replaceRecords(scratch, target.records));
  let revision = generation(db);
  function change(write: () => void) {
    if (generation(db) !== revision) throw Error("Diary changed");
    transaction(db, write);
    revision = generation(db);
  }
  function discard() {
    try {
      clearInbox(db);
    } catch {
      // The diary may already be closed. The next backup or restore clears it.
    }
  }
  try {
    change(() => clearInbox(db));
    for (const bundle of bundles) {
      const photos = await readBundle(await message(), bundle, id, hash);
      change(() => photos.forEach((p) => stage(db, p.digest, p.jpeg)));
    }
    if (left) throw Error("Invalid backup");
    // The current diary's own photos need digests before it can be compared.
    await fingerprint(db, hash);
    revision = generation(db);
  } catch (error) {
    discard();
    throw error;
  }
  let used = false;
  return {
    ...summary(db, target),
    discard() {
      if (!used) discard();
      used = true;
    },
    apply() {
      if (used || generation(db) !== revision) throw Error("Expired preview");
      used = true;
      transaction(db, () => {
        applyOutline(
          db,
          parseOutline({ ...target, records: keepProfile(db, target.records) }),
        );
        db.execSync("DELETE FROM sync_state");
      });
    },
  };
}
