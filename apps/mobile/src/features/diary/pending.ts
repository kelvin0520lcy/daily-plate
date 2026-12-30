import type { Order } from "@diary/core";
import type { Draft } from "./draft";

type Pending = { draft: Draft; origin?: Order; creating: boolean };
// The repository belongs to one open session. Android can recreate a screen
// without closing it. Never put incomplete meals or photos in a backup or sync.
const held = new WeakMap<object, { value: Pending; until: number }>();
export function pendingDraft(session: object, now = Date.now()) {
  const slot = held.get(session);
  if (!slot) return;
  if (now >= slot.until) {
    held.delete(session);
    return;
  }
  return slot.value;
}
export function holdDraft(session: object, value: Pending, now = Date.now()) {
  held.set(session, { value, until: now + 30 * 60 * 1000 });
}
export function forgetDraft(session: object, operation?: string) {
  if (!operation || held.get(session)?.value.draft.operation === operation)
    held.delete(session);
}
