/** Why a diary did not open. Startup explains each one. */
export type Reason =
  /** Secure storage could not be read, often because the phone is locked. */
  | "key-unreadable"
  /** Secure storage works but holds no usable key for this diary. */
  | "key-missing"
  /** This build has no SQLCipher, so it must not touch the file. */
  | "unsupported"
  /** The file did not open with its key. */
  | "unreadable"
  /** A later version of the app has changed the format. */
  | "newer"
  /** Changing the format for this version failed and was undone. */
  | "update";

export class OpenFailure extends Error {
  constructor(
    readonly reason: Reason,
    cause?: unknown,
  ) {
    super("Diary did not open: " + reason, { cause });
  }
}
/** Names the step that failed, unless the error already says why. */
export function step<T>(reason: Reason, run: () => T): T {
  try {
    return run();
  } catch (error) {
    throw error instanceof OpenFailure ? error : new OpenFailure(reason, error);
  }
}
