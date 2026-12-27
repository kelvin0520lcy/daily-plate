export type Resolution = {
  revision: number;
  generation: string;
  choice: "phone" | "cloud";
};
export type Report =
  | { kind: "ok"; changed: boolean }
  | {
      kind: "conflict";
      revision: number;
      generation: string;
      conflicts: string[];
    }
  | {
      kind:
        | "erased"
        | "deleted"
        | "offline"
        | "locked"
        | "login"
        | "stale"
        | "large"
        | "unavailable"
        | "storage";
    };
export interface Cloud {
  enabled: () => boolean;
  run: (
    signal: AbortSignal,
    password?: string,
    decision?: Resolution,
  ) => Promise<Report>;
  pause: () => void;
  erase: (signal: AbortSignal) => Promise<Report>;
}
