import { listed, type Order } from "@diary/core";
import type { PhotoWork } from "../capture/model";
import { mealTitle } from "../catalogue/model";
import { type Draft, titleText } from "./draft";
import type { Diary } from "./model";

export type Pending = {
  draft: Draft;
  origin?: Order;
  creating: boolean;
  /** Set while the meal is still on the photo screen. */
  photo?: PhotoWork;
};
/** What to call an unfinished meal, with its weight when it is one food. */
export function pendingName({ draft, photo }: Pending) {
  const foods = draft.inputs.filter((input) => input.name.trim());
  const [only] = foods;
  const name =
    photo?.analysis.title.trim() || titleText(draft).trim() || mealTitle(foods);
  if (!name) return draft.photo || photo ? "Photo meal" : "No name yet";
  return listed(
    name.slice(0, 1).toUpperCase() + name.slice(1),
    !photo &&
      foods.length === 1 &&
      !!only?.amount.trim() &&
      only.amount.trim() + " g",
  );
}
type Session = Pick<Diary, "unfinished">;
type Slot = { value: Pending; until: number };
// A draft written by a build with another format is dropped, not guessed at.
const format = 1;
const life = 24 * 60 * 60 * 1000;
// The repository belongs to one open session. Android can recreate a screen
// without closing it. Never put incomplete meals or photos in a backup or sync.
const held = new WeakMap<Session, Slot>();
// What the phone holds, so an unchanged meal isn't written again.
const stored = new WeakMap<Session, { operation?: string; text: string }>();

function erase(session: Session) {
  try {
    session.unfinished?.clear();
    stored.set(session, { text: "" });
  } catch {
    // It is tried again the next time the app is left, and expires anyway.
    stored.delete(session);
  }
}
/** Reads back the meal that was open when the app was closed. */
function load(session: Session, now: number) {
  if (stored.has(session)) return;
  stored.set(session, { text: "" });
  try {
    const row = session.unfinished?.read();
    if (!row) return;
    const saved = JSON.parse(row.text) as { format: number; value: Pending };
    if (saved.format !== format || now >= row.until) return erase(session);
    stored.set(session, {
      operation: saved.value.draft.operation,
      text: row.text,
    });
    // A photo meal is only ever on disk. Anything else in memory is newer.
    if (saved.value.photo || !held.has(session))
      held.set(session, { value: saved.value, until: row.until });
  } catch {
    erase(session);
  }
}
/** For a new screen, which knows nothing of the photo meal the old one had. */
export function reopenDraft(session: Session, now = Date.now()) {
  stored.delete(session);
  return pendingDraft(session, now);
}
export function pendingDraft(session: Session, now = Date.now()) {
  load(session, now);
  const slot = held.get(session);
  if (!slot) return;
  if (now >= slot.until) {
    forgetDraft(session, slot.value.draft.operation);
    return;
  }
  return slot.value;
}
export function holdDraft(session: Session, value: Pending, now = Date.now()) {
  held.set(session, { value, until: now + life });
}
/**
 * Writes the meal in progress to the encrypted diary file. Android may close
 * the app at any time once another one is open.
 */
export function storeDraft(session: Session, open?: Pending, now = Date.now()) {
  if (!session.unfinished) return;
  const waiting = pendingDraft(session, now);
  const value = open ?? waiting;
  if (!value) {
    if (stored.get(session)?.text !== "") erase(session);
    return;
  }
  const text = JSON.stringify({ format, value });
  if (stored.get(session)?.text === text) return;
  const until = open ? now + life : held.get(session)!.until;
  try {
    session.unfinished.write(text, until);
    stored.set(session, { operation: value.draft.operation, text });
  } catch {
    // A full phone must not stop the meal on screen.
  }
}
export function forgetDraft(session: Session, operation?: string) {
  if (!operation || held.get(session)?.value.draft.operation === operation)
    held.delete(session);
  if (!operation || stored.get(session)?.operation === operation)
    erase(session);
}
