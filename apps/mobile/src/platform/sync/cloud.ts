import type { Cloud, Report } from "../../features/cloud/model";
import { exchangeFor, wireCodec, LoginRequired, Unavailable } from "./exchange";
import { syncEngine, InvalidKey, Stale, Oversize } from "./engine";
import { cipher } from "../backup/secureFiles";
import { migrate, type Connection } from "../storage/database";
import { openDatabaseSync } from "expo-sqlite";
import type { Login } from "../../features/capture/model";
import type { profiles } from "../account/profiles";

type Vault = ReturnType<ReturnType<typeof profiles>["vault"]>;
function failure(error: unknown): Report {
  if (error instanceof LoginRequired) return { kind: "login" };
  if (error instanceof InvalidKey) return { kind: "locked" };
  if (error instanceof Stale) return { kind: "stale" };
  if (
    error instanceof Oversize ||
    (error instanceof Error && error.message === "Backup too large")
  )
    return { kind: "large" };
  if (error instanceof Unavailable) return { kind: "unavailable" };
  return { kind: "offline" };
}
export function cloudFor(
  db: Connection,
  vault: Vault,
  key: string,
  login: Login,
): Cloud | undefined {
  if (!cipher || !login.authorize || !login.expire) return;
  const exchange = exchangeFor(key, login.authorize, login.expire);
  const engine = syncEngine(
    db,
    vault.owner,
    exchange,
    wireCodec(cipher),
    () => {
      const scratch = openDatabaseSync(":memory:", { useNewConnection: true });
      try {
        scratch.execSync("PRAGMA temp_store=MEMORY");
        migrate(scratch);
        return scratch;
      } catch (error) {
        scratch.closeSync();
        throw error;
      }
    },
  );
  function pause() {
    vault.saveSecret("");
  }
  return {
    enabled() {
      try {
        return !!vault.secret();
      } catch {
        return false;
      }
    },
    pause,
    async run(signal, password, decision) {
      try {
        const secret = password ?? vault.secret();
        if (!secret || !vault.readAuth()) return { kind: "login" };
        if (
          !password &&
          !db.getFirstSync("SELECT id FROM sync_state WHERE id=1")
        ) {
          pause();
          return { kind: "erased" };
        }
        const output = await engine.run(
          secret,
          signal,
          decision,
          password !== undefined,
        );
        if (signal.aborted) throw new Stale();
        if (output.kind === "erased") pause();
        if (output.kind === "ok" && password) {
          try {
            vault.saveSecret(password);
          } catch {
            return { kind: "storage" };
          }
        }
        return output;
      } catch (error) {
        return failure(error);
      }
    },
    async erase(signal) {
      try {
        if (!vault.readAuth()) return { kind: "login" };
        // Stop local uploads before issuing an erase, including on a lost response.
        pause();
        await engine.erase(signal);
        return { kind: "deleted" };
      } catch (error) {
        return failure(error);
      }
    },
  };
}
