import { fromByteArray, toByteArray } from "base64-js";
import { z } from "zod";
import { testing } from "../account/profiles";
import {
  Oversize,
  Stale,
  type Codec,
  type Exchange,
  type Parts,
} from "./engine";
export class LoginRequired extends Error {}
export class Unavailable extends Error {}
const status = z.literal("ok");
const result = z.strictObject({
  status,
  revision: z.int().nonnegative(),
  epoch: z.int().nonnegative(),
  payload: z.string().min(72).max(21333404).nullable(),
});
const listed = z.strictObject({ status, parts: z.array(z.uuid()) });
const part = z.strictObject({
  status,
  payload: z.string().min(72).max(4000000),
});
const saved = z.strictObject({ status });
/** One stalled request gives up. A long sync of many requests may continue. */
const patience = 45000;
type Send = (
  name: string,
  args: object,
  signal: AbortSignal,
) => Promise<unknown>;

function caller(
  key: string,
  authorize: (signal: AbortSignal) => Promise<string>,
  expire: () => void,
  send: typeof fetch,
): Send {
  return async (name, args, outer) => {
    const job = new AbortController();
    const stop = () => job.abort();
    if (outer.aborted) stop();
    outer.addEventListener("abort", stop);
    const timer = setTimeout(stop, patience);
    try {
      const access = await authorize(job.signal);
      if (job.signal.aborted && !outer.aborted) throw Error("Timed out");
      if (!access || outer.aborted) throw new LoginRequired();
      const response = await send(testing + "/rest/v1/rpc/" + name, {
        method: "POST",
        redirect: "error",
        signal: job.signal,
        headers: {
          apikey: key,
          Authorization: "Bearer " + access,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
      });
      if (response.status === 401 || response.status === 403) {
        expire();
        throw new LoginRequired();
      }
      if (response.status === 404) throw new Unavailable();
      if (!response.ok) throw Error("Exchange failed");
      const reply = await response.json();
      if (reply?.status === "stale") throw new Stale();
      if (reply?.status === "full") throw new Oversize();
      return reply;
    } finally {
      clearTimeout(timer);
      outer.removeEventListener("abort", stop);
    }
  };
}
export function exchangeFor(
  key: string,
  authorize: (signal: AbortSignal) => Promise<string>,
  expire: () => void,
  send: typeof fetch = fetch,
): { exchange: Exchange; parts: Parts } {
  const call = caller(key, authorize, expire, send);
  const parts = (
    action: "list" | "read" | "write",
    signal: AbortSignal,
    args: { expected?: number; part?: string; body?: string } = {},
  ) =>
    call(
      "plate_part",
      { action, expected: null, part: null, body: null, ...args },
      signal,
    );
  return {
    exchange: async (action, expected, body, signal) =>
      result.parse(
        await call("plate_sync", { action, expected, body }, signal),
      ),
    parts: {
      list: async (signal) => listed.parse(await parts("list", signal)).parts,
      read: async (id, signal) =>
        part.parse(await parts("read", signal, { part: id })).payload,
      write: async (id, expected, body, signal) => {
        saved.parse(await parts("write", signal, { part: id, expected, body }));
      },
      commit: async (expected, body, ids, signal) =>
        result.parse(
          await call("plate_commit", { expected, body, parts: ids }, signal),
        ),
    },
  };
}
export function wireCodec(native: {
  seal: (text: string, password: string) => Promise<Uint8Array>;
  open: (bytes: Uint8Array, password: string) => Promise<string>;
}): Codec {
  return {
    async seal(text, password) {
      const bytes = await native.seal(text, password);
      return fromByteArray(bytes);
    },
    async open(text, password) {
      if (text.length > 21333404 || text.length % 4)
        throw Error("Invalid encoding");
      return native.open(toByteArray(text), password);
    },
  };
}
