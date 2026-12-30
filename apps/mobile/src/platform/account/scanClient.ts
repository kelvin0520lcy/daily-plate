import { request, parseResult } from "@diary/contracts";
import type { Login, Scanner } from "../../features/capture/model";
import { testing, confirmed } from "./profiles";
export function scanClient(
  key: string | undefined,
  uuid: () => string,
  send: typeof fetch = fetch,
  vault?: {
    owner?: string;
    readAuth?: () => string;
    rotate?: (token: string) => void;
    disableScan?: () => void;
    read: () => string | null;
    write: (value: string) => void;
  },
): Login | undefined {
  if (!key?.startsWith("sb_publishable_")) return undefined;
  const headers = { "Content-Type": "application/json", apikey: key };

  let access = "",
    expires = 0,
    generation = 0;
  // Match the ledger's Singapore calendar without depending on the phone's zone.
  const pilotDay = () => Math.floor((Date.now() + 8 * 3600000) / 86400000);
  let limitedDay: number | undefined;
  let refreshing: Promise<void> | undefined;
  function signOut(revoked = false) {
    generation++;
    limitedDay = undefined;
    access = "";
    expires = 0;
    refreshing = undefined;
    if (!revoked && vault?.disableScan) vault.disableScan();
    else vault?.write("");
  }
  async function authenticate(
    payload: { email: string; password: string } | { refresh_token: string },
    signal: AbortSignal,
  ) {
    const id = generation;
    const refresh = "refresh_token" in payload;
    const response = await send(
      testing +
        "/auth/v1/token?grant_type=" +
        (refresh ? "refresh_token" : "password"),
      {
        method: "POST",
        redirect: "error",
        headers,
        signal,
        body: JSON.stringify(payload),
      },
    );
    if (id !== generation) throw Error("Signed out");
    if (!response.ok) {
      if (refresh && [400, 401, 403].includes(response.status)) {
        signOut(true);
        throw Error("Scan: Session expired. Sign in again.");
      }
      throw Error("Authentication unavailable");
    }
    const data = await response.json();
    if (
      id !== generation ||
      signal.aborted ||
      typeof data.access_token !== "string" ||
      !data.access_token
    )
      throw Error("No session");
    if (vault?.owner) {
      try {
        if (confirmed(data.user).id !== vault.owner)
          throw Error("Account mismatch");
      } catch {
        if (refresh) signOut(true);
        throw Error("Use the diary account");
      }
    }
    if (vault) {
      if (typeof data.refresh_token !== "string" || !data.refresh_token)
        throw Error("Missing refresh token");
      if (refresh && vault.rotate) vault.rotate(data.refresh_token);
      else vault.write(data.refresh_token);
    }
    access = data.access_token;
    expires = Date.now() + (Number(data.expires_in ?? 3600) - 60) * 1000;
  }
  async function authorize(signal: AbortSignal) {
    const id = generation;
    if (signal.aborted || (vault?.readAuth && !vault.readAuth()))
      throw Error("Session unavailable");
    if (!access || Date.now() >= expires) {
      const refresh_token = vault?.readAuth?.() ?? vault?.read();
      if (!refresh_token) throw Error("Scan: Sign in again.");
      const job = (refreshing ??= authenticate({ refresh_token }, signal));
      try {
        await job;
      } finally {
        if (refreshing === job) refreshing = undefined;
      }
    }
    if (id !== generation || signal.aborted) throw Error("Cancelled");
    return access;
  }
  function scanner(): Scanner {
    const id = generation;
    const scan: Scanner = async (mode, image, signal, hint) => {
      if (id !== generation || signal.aborted) throw Error("Cancelled");
      const day = pilotDay();
      if (limitedDay === day)
        throw Error("Scan: Scan limit reached. Use offline portions.");
      const token = await authorize(signal);
      if (id !== generation || signal.aborted) throw Error("Cancelled");
      const body = request.parse({
        version: 1,
        id: uuid(),
        mode,
        image,
        ...(mode === "plate" && hint?.trim() ? { hint: hint.trim() } : {}),
      });
      const reply = await send(testing + "/functions/v1/scan", {
        method: "POST",
        redirect: "error",
        headers: {
          ...headers,
          "x-plate-details": "2",
          "x-plate-points": "1",
          "x-plate-regions": "1",
          Authorization: "Bearer " + token,
        },
        signal,
        body: JSON.stringify(body),
      });
      if (id !== generation) throw Error("Signed out");
      if (reply.status === 429) limitedDay = day;
      if (reply.status === 401) expires = 0;
      if (!reply.ok)
        throw Error(
          "Scan: " +
            ((
              {
                400: hint
                  ? "Try again without a dish name."
                  : "Unsupported photo format. Take a fresh photo.",
                401: "Sign in again.",
                408: "The scan timed out.",
                409: "This shot was already submitted.",
                422:
                  mode === "plate"
                    ? "GPT couldn’t identify food in this crop."
                    : "The nutrition label was unclear.",
                502: "The analysis service couldn’t complete this scan.",
                504: "GPT timed out.",
                403: "Pilot access hasn’t been granted.",
                429: "Scan limit reached. Use offline portions.",
                503: "GPT is offline. Use the local estimate.",
              } as Record<number, string>
            )[reply.status] ?? "The scan service is unavailable."),
        );
      const result = await reply.json();
      if (id !== generation || signal.aborted) throw Error("Cancelled");
      return parseResult(mode, result);
    };
    scan.prepare = async (signal) => {
      if (id !== generation) throw Error("Cancelled");
      await authorize(signal);
    };
    return scan;
  }

  const login: Login = async (email, password, signal) => {
    if (access || refreshing) signOut();
    const previous = ++generation;
    limitedDay = undefined;
    await authenticate({ email: email.trim(), password }, signal);
    if (previous !== generation) throw Error("Cancelled");
    return scanner();
  };
  login.resume = () => {
    try {
      return (vault?.owner ? vault.read() : access || vault?.read())
        ? scanner()
        : undefined;
    } catch {
      return undefined;
    }
  };
  login.quota = async (signal) => {
    if (!login.resume?.()) throw Error("Scan session unavailable");
    const id = generation;
    const day = pilotDay();
    const token = await authorize(signal);
    const response = await send(testing + "/rest/v1/rpc/plate_scan_quota", {
      method: "POST",
      redirect: "error",
      headers: { ...headers, Authorization: "Bearer " + token },
      body: "{}",
      signal,
    });
    if (id !== generation || signal.aborted) throw Error("Cancelled");
    if (response.status === 401) expires = 0;
    if (!response.ok) throw Error("Quota unavailable");
    const result = await response.json();
    if (
      id !== generation ||
      signal.aborted ||
      day !== pilotDay() ||
      !login.resume?.()
    )
      throw Error("Cancelled");
    if (result === null) return null;
    const { limit, used } = result;
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 60 ||
      !Number.isSafeInteger(used) ||
      used < 0
    )
      throw Error("Invalid quota");
    // An explicit refresh can detect a same-day operator increase. The
    // reservation still checks the daily and monthly limits on every upload.
    limitedDay = used >= limit ? day : undefined;
    return { limit, used };
  };
  login.signOut = () => signOut();
  if (vault?.owner) {
    login.authorize = authorize;
    login.expire = () => {
      expires = 0;
    };
  }
  return login;
}
