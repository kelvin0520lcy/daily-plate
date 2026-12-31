import { z } from "zod";
import { transaction, type Connection } from "../storage/database";
import {
  clearInbox,
  fingerprint,
  hasPhoto,
  photoSize,
  readPhoto,
  stage,
  type Hash,
} from "../storage/photos";
import { generation, maxPlaintext, parseContents } from "../backup/portable";
import {
  applyOutline,
  digestsIn,
  outline,
  parseOutline,
  toContents,
  toOutline,
} from "../backup/outline";
import {
  bundleSchema,
  covers,
  pack,
  readBundle,
  writeBundle,
  type Bundle,
} from "../backup/bundles";
import { reconcile, type Copy, type Choice } from "./merge";

export type Head = { revision: number; epoch: number; payload: string | null };
export type Exchange = (
  action: "read" | "write" | "erase",
  expected: number,
  body: string | null,
  signal: AbortSignal,
) => Promise<Head>;
/** Photo bundles stored beside the records, for diaries too large for one message. */
export interface Parts {
  list: (signal: AbortSignal) => Promise<string[]>;
  read: (id: string, signal: AbortSignal) => Promise<string>;
  write: (
    id: string,
    expected: number,
    body: string,
    signal: AbortSignal,
  ) => Promise<void>;
  /** Replace the records and drop every bundle that isn't listed. */
  commit: (
    expected: number,
    body: string,
    ids: string[],
    signal: AbortSignal,
  ) => Promise<Head>;
}
export interface Codec {
  seal: (text: string, password: string) => Promise<string>;
  open: (body: string, password: string) => Promise<string>;
}
type State = {
  revision: number;
  epoch: number;
  base: string | null;
  pending: string | null;
  parts: string | null;
};
/** Below this the whole diary stays one message, which Build 36 can read. */
export const wholeLimit = 4_000_000;
const bundleTarget = 2_000_000;
export type Decision = { revision: number; generation: string; choice: Choice };
export type Outcome =
  | { kind: "ok"; changed: boolean }
  | { kind: "erased" }
  | {
      kind: "conflict";
      revision: number;
      generation: string;
      conflicts: string[];
    };
export class InvalidKey extends Error {}
export class Oversize extends Error {}
export class Stale extends Error {}
const envelope = {
  owner: z.string(),
  revision: z.int().positive(),
  epoch: z.int().nonnegative(),
  data: z.unknown(),
  removed: z.array(z.string().max(160)),
};
const message = z.discriminatedUnion("format", [
  z.strictObject({ format: z.literal(1), ...envelope }),
  z.strictObject({
    format: z.literal(2),
    ...envelope,
    bundles: z.array(bundleSchema),
  }),
]);
/** Bundles on the server, and those an unfinished upload was sending. */
type Stored = { bundles?: Bundle[]; sending: Bundle[] };
function checkpoint(
  db: Connection,
  { revision, epoch }: Head,
  base: string | null,
  pending: string | null,
  parts: Stored,
) {
  db.runSync(
    "INSERT OR REPLACE INTO sync_state(id,revision,epoch,base,pending,parts) VALUES(1,?,?,nullif(?,''),nullif(?,''),?)",
    revision,
    epoch,
    base ?? "",
    pending ?? "",
    JSON.stringify(parts),
  );
}
export function syncEngine(
  db: Connection,
  owner: string,
  exchange: Exchange,
  parts: Parts,
  codec: Codec,
  hash: Hash,
  newId: () => string,
) {
  let clean = "";
  function guard(signal: AbortSignal, expected: string) {
    if (signal.aborted || generation(db) !== expected) throw new Stale();
  }
  /** Checkpoints from Build 36 and earlier include every photo. */
  async function restoreCopy(text: string): Promise<Copy> {
    const { data, removed } = JSON.parse(text);
    return {
      data:
        data.format === 2
          ? await toOutline(data, hash, new Map())
          : (data as Copy["data"]),
      removed,
    };
  }
  async function receive(head: Head, payload: string, password: string) {
    try {
      const value = message.parse(
        JSON.parse(await codec.open(payload, password)),
      );
      if (
        value.owner !== owner ||
        value.revision !== head.revision ||
        value.epoch !== head.epoch
      )
        throw new Error();
      const { removed } = value;
      const photos = new Map<string, string>();
      if (value.format === 1) {
        const contents = parseContents(JSON.stringify(value.data));
        const data = await toOutline(contents, hash, photos);
        return { copy: { data, removed }, photos };
      }
      const data = parseOutline(value.data);
      const { bundles } = value;
      if (!covers(bundles, digestsIn(data))) throw new Error();
      return { copy: { data, removed }, photos, bundles };
    } catch {
      throw new InvalidKey();
    }
  }
  async function download(
    bundle: Bundle,
    password: string,
    signal: AbortSignal,
  ) {
    const body = await parts.read(bundle.id, signal);
    try {
      return await readBundle(
        await codec.open(body, password),
        bundle,
        owner,
        hash,
      );
    } catch {
      throw new InvalidKey();
    }
  }
  /** Whether the diary still fits in one message. */
  function whole(copy: Copy) {
    let size = JSON.stringify(copy).length;
    for (const p of [...copy.data.meals, ...copy.data.orders]) {
      if (size > wholeLimit) break;
      size += photoSize(db, p.digest);
    }
    return size <= wholeLimit;
  }
  async function seal(value: object, password: string) {
    const plain = JSON.stringify(value);
    if (new TextEncoder().encode(plain).length > maxPlaintext)
      throw new Oversize();
    return codec.seal(plain, password);
  }
  async function run(
    password: string,
    signal: AbortSignal,
    decision?: Decision,
    enroll = false,
  ): Promise<Outcome> {
    let start = generation(db);
    const meta = db.getFirstSync<{ revision: number; epoch: number }>(
      "SELECT revision,epoch FROM sync_state WHERE id=1",
    );
    const head = await exchange(
      "read",
      enroll ? -1 : (meta?.revision ?? -1),
      null,
      signal,
    );
    guard(signal, start);
    if (meta && (head.revision < meta.revision || head.epoch < meta.epoch))
      throw new Stale();
    const erased = meta && head.epoch !== meta.epoch;
    if (erased && !enroll) return { kind: "erased" };
    if (!enroll && meta && head.revision === meta.revision && clean === start)
      return { kind: "ok", changed: false };
    const state = erased
      ? null
      : db.getFirstSync<State>("SELECT * FROM sync_state WHERE id=1");
    const known: Stored = state?.parts
      ? JSON.parse(state.parts)
      : { sending: [] };
    const base = state?.base ? await restoreCopy(state.base) : undefined;
    let remote: Copy | undefined;
    // Undefined while the cloud copy is a single message.
    let stored: Bundle[] | undefined;
    let inline = new Map<string, string>();
    if (head.payload !== null) {
      const received = await receive(head, head.payload, password);
      remote = received.copy;
      stored = received.bundles;
      inline = received.photos;
    } else if (!enroll && head.revision === state?.revision) {
      remote = base;
      stored = known.bundles;
    } else if (head.revision > 0 && !head.epoch) throw new Stale();
    const seen = remote ? JSON.stringify(remote) : null;
    // Recover a successful write whose acknowledgement was lost.
    const pending = state?.pending
      ? JSON.stringify(await restoreCopy(state.pending))
      : null;
    const ancestor = pending && pending === seen ? remote : base;
    guard(signal, start);
    await fingerprint(db, hash);
    start = generation(db);
    const local = outline(db);
    const current =
      decision?.revision === head.revision && decision.generation === start;
    const { copy, conflicts } = reconcile(
      ancestor,
      local,
      remote,
      current ? decision.choice : undefined,
    );
    if (conflicts.length && !current)
      return {
        kind: "conflict",
        revision: head.revision,
        generation: start,
        conflicts,
      };
    // Normalize schema key order before comparing pending and received copies.
    copy.data = parseOutline(copy.data);
    const next = JSON.stringify(copy);
    const changed = JSON.stringify(copy.data) !== JSON.stringify(local);
    const upload = next !== seen;

    const missing = new Set(
      [...digestsIn(copy.data)].filter((p) => !hasPhoto(db, p)),
    );
    // Staged photos survive an interruption, so a retry carries on from here.
    function receivePhotos(photos: Iterable<[string, string]>) {
      guard(signal, start);
      transaction(db, () => {
        for (const [digest, jpeg] of photos)
          if (missing.delete(digest)) stage(db, digest, jpeg);
      });
      start = generation(db);
    }
    if (missing.size && inline.size) receivePhotos(inline);
    for (const bundle of stored ?? []) {
      if (!bundle.photos.some((p) => missing.has(p))) continue;
      const photos = await download(bundle, password, signal);
      receivePhotos(photos.map((p) => [p.digest, p.jpeg]));
    }
    if (missing.size) throw Error("Missing photos");

    let plan: { bundles: Bundle[]; fresh: Bundle[] } | undefined;
    if (upload && (stored || !whole(copy))) {
      const existing = [...(stored ?? [])];
      if (known.sending.length) {
        const sent = new Set(await parts.list(signal));
        for (const b of known.sending)
          if (sent.has(b.id) && !existing.some((e) => e.id === b.id))
            existing.push(b);
      }
      guard(signal, start);
      plan = pack(db, digestsIn(copy.data), existing, bundleTarget, newId);
    }
    const sending = plan
      ? plan.bundles.filter((b) => !stored?.some((e) => e.id === b.id))
      : [];
    guard(signal, start);
    transaction(db, () => {
      if (changed) applyOutline(db, copy.data);
      checkpoint(db, head, seen, upload ? next : null, {
        bundles: stored,
        sending,
      });
    });
    start = generation(db);
    if (upload) {
      const revision = head.revision + 1;
      const envelope = { owner, revision, epoch: head.epoch };
      let ack: Head;
      if (plan) {
        for (const bundle of plan.fresh) {
          const body = await codec.seal(
            writeBundle(db, bundle, owner),
            password,
          );
          guard(signal, start);
          await parts.write(bundle.id, head.revision, body, signal);
          guard(signal, start);
        }
        const { bundles } = plan;
        const body = await seal(
          { format: 2, ...envelope, ...copy, bundles },
          password,
        );
        guard(signal, start);
        const ids = bundles.map((b) => b.id);
        ack = await parts.commit(head.revision, body, ids, signal);
      } else {
        const data = toContents(copy.data, (p) => readPhoto(db, p));
        const body = await seal(
          { format: 1, ...envelope, data, removed: copy.removed },
          password,
        );
        guard(signal, start);
        ack = await exchange("write", head.revision, body, signal);
      }
      guard(signal, start);
      if (ack.revision !== revision || ack.epoch !== head.epoch)
        throw new Stale();
      checkpoint(db, ack, next, null, { bundles: plan?.bundles, sending: [] });
    }
    clearInbox(db);
    clean = generation(db);
    return { kind: "ok", changed };
  }
  async function erase(signal: AbortSignal) {
    const head = await exchange("read", -1, null, signal);
    if (signal.aborted) throw new Stale();
    const ack = await exchange("erase", head.revision, null, signal);
    if (
      signal.aborted ||
      ack.epoch !== head.epoch + 1 ||
      ack.revision !== head.revision + 1
    )
      throw new Stale();
    db.execSync("DELETE FROM sync_state");
    clean = "";
  }
  return { run, erase };
}
