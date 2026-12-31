import { OpenFailure, type Reason } from "../platform/storage/failure";

export type Problem = Reason | "reset" | "unknown";
export const problemOf = (error: unknown): Problem =>
  error instanceof OpenFailure ? error.reason : "unknown";

/** What the startup screen says. None of these change or delete the diary. */
export const problems: Record<Problem, { title: string; text: string }> = {
  "key-unreadable": {
    title: "Diary locked",
    text: "Your phone didn’t hand over the key that opens your diary. Unlock your phone, then retry.",
  },
  "key-missing": {
    title: "Diary key missing",
    text: "Your diary is still on this phone, but the key that opens it isn’t. Restart your phone and retry. If that doesn’t help, you’ll need a backup to get your meals back.",
  },
  unsupported: {
    title: "This version can’t open your diary",
    text: "This copy of Daily Plate was built without encryption support. Install a release version over it, then retry.",
  },
  unreadable: {
    title: "Couldn’t read your diary",
    text: "Your diary file is on this phone but didn’t open. Restart your phone and retry. If it keeps happening, the file may be damaged and you may need a backup.",
  },
  newer: {
    title: "Update Daily Plate",
    text: "A newer version of Daily Plate has already updated this diary. Install the latest version over this one to open it.",
  },
  update: {
    title: "Diary update didn’t finish",
    text: "This version needs to update your diary first, and that failed. Your meals are unchanged. Free up some storage, then retry.",
  },
  reset: {
    title: "Reset incomplete",
    text: "Deletion could not be verified. Retry to reopen the diary and check what remains before using the app.",
  },
  unknown: {
    title: "Couldn’t open your diary",
    text: "Something went wrong while starting. Unlock your phone, then retry. If that doesn’t help, restart it.",
  },
};
