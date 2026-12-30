import { fromByteArray, toByteArray } from "base64-js";
import { z } from "zod";
import { testing } from "../account/profiles";
import { Stale, type Codec, type Exchange } from "./engine";
export class LoginRequired extends Error {}
export class Unavailable extends Error {}
const result = z.strictObject({
  status: z.literal("ok"),
  revision: z.int().nonnegative(),
  epoch: z.int().nonnegative(),
  payload: z.string().min(72).max(21333404).nullable(),
});
export function exchangeFor(
  key: string,
  authorize: (signal: AbortSignal) => Promise<string>,
  expire: () => void,
  send: typeof fetch = fetch,
): Exchange {
  return async (action, expected, body, signal) => {
    const access = await authorize(signal);
    if (!access || signal.aborted) throw new LoginRequired();
    const response = await send(testing + "/rest/v1/rpc/plate_sync", {
      method: "POST",
      redirect: "error",
      signal,
      headers: {
        apikey: key,
        Authorization: "Bearer " + access,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, expected, body }),
    });
    if (response.status === 401 || response.status === 403) {
      expire();
      throw new LoginRequired();
    }
    if (response.status === 404) throw new Unavailable();
    if (!response.ok) throw Error("Exchange failed");
    const reply = await response.json();
    if (reply?.status === "stale") throw new Stale();
    return result.parse(reply);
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
