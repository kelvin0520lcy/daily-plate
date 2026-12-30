import { z } from "zod";
import { transaction, type Connection } from "../storage/database";
import {
  snapshot,
  parseContents,
  writeContents,
  generation,
  maxPlaintext,
} from "../backup/portable";
import { reconcile, type Copy, type Choice } from "./merge";

export type Head = { revision: number; epoch: number; payload: string | null };
export type Exchange = (
  action: "read" | "write" | "erase",
  expected: number,
  body: string | null,
  signal: AbortSignal,
) => Promise<Head>;
export interface Codec {
  seal: (text: string, password: string) => Promise<string>;
  open: (body: string, password: string) => Promise<string>;
}
type State = {
  revision: number;
  epoch: number;
  base: string | null;
  pending: string | null;
};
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
const message = z.strictObject({
  format: z.literal(1),
  owner: z.string(),
  revision: z.int().positive(),
  epoch: z.int().nonnegative(),
  data: z.unknown(),
  removed: z.array(z.string().max(160)),
});
function checkpoint(
  db: Connection,
  revision: number,
  epoch: number,
  base: string | null,
  pending: string | null,
) {
  db.runSync(
    "INSERT OR REPLACE INTO sync_state(id,revision,epoch,base,pending) VALUES(1,?,?,nullif(?,''),nullif(?,''))",
    revision,
    epoch,
    base ?? "",
    pending ?? "",
  );
}
export function syncEngine(
  db: Connection,
  owner: string,
  exchange: Exchange,
  codec: Codec,
  scratch: () => Connection & { closeSync?: () => void },
) {
  let clean = "";
  function validate(copy: Copy) {
    const temp = scratch();
    try {
      temp.execSync("PRAGMA temp_store=MEMORY");
      transaction(temp, () => writeContents(temp, copy.data));
    } finally {
      temp.closeSync?.();
    }
  }
  function guard(signal: AbortSignal, expected: string) {
    if (signal.aborted || generation(db) !== expected) throw new Stale();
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
    const base: Copy | undefined = state?.base
      ? JSON.parse(state.base)
      : undefined;
    let remote: Copy | undefined;
    if (head.payload !== null) {
      try {
        const plain = await codec.open(head.payload, password);
        const value = message.parse(JSON.parse(plain));
        if (
          value.owner !== owner ||
          value.revision !== head.revision ||
          value.epoch !== head.epoch
        )
          throw new Error();
        remote = {
          data: parseContents(JSON.stringify(value.data)),
          removed: value.removed,
        };
        validate(remote);
      } catch {
        throw new InvalidKey();
      }
    } else if (!enroll && head.revision === state?.revision) remote = base;
    else if (head.revision > 0 && !head.epoch) throw new Stale();
    guard(signal, start);
    const seen = remote ? JSON.stringify(remote) : null;
    // Recover a successful write whose acknowledgement was lost.
    const ancestor = state?.pending && state.pending === seen ? remote : base;
    const local = snapshot(db);
    const current =
      decision?.revision === head.revision && decision.generation === start;
    const { copy, conflicts } = reconcile(
      ancestor,
      parseContents(local),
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
    // Normalize schema key order before comparing pending and received snapshots.
    copy.data = parseContents(JSON.stringify(copy.data));
    const next = JSON.stringify(copy);
    const changed = JSON.stringify(copy.data) !== local;
    if (changed) validate(copy);
    const upload = next !== seen;
    let sealed: string | null = null;
    if (upload) {
      const plain = JSON.stringify({
        format: 1,
        owner,
        revision: head.revision + 1,
        epoch: head.epoch,
        ...copy,
      });
      if (new TextEncoder().encode(plain).length > maxPlaintext)
        throw new Oversize();
      sealed = await codec.seal(plain, password);
    }
    guard(signal, start);
    transaction(db, () => {
      if (changed) writeContents(db, copy.data);
      checkpoint(db, head.revision, head.epoch, seen, upload ? next : null);
    });
    start = generation(db);
    if (sealed) {
      const ack = await exchange("write", head.revision, sealed, signal);
      guard(signal, start);
      if (ack.revision !== head.revision + 1 || ack.epoch !== head.epoch)
        throw new Stale();
      checkpoint(db, ack.revision, ack.epoch, next, null);
    }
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
