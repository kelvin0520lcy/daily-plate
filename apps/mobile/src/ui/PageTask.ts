import { createContext, useContext, useEffect, useRef } from "react";

/** A short task inside a page, such as moving a dot on the photo. */
export type PageTask = {
  /** The page must not scroll meanwhile. */
  still: boolean;
  /** Android's Back button ends the task instead of leaving the page. */
  leave: () => void;
};
export const PageTaskContext = createContext<(task?: PageTask) => void>(
  () => {},
);

/**
 * Tells the page about a task while it is `active`. Android starts to scroll
 * before a quick vertical drag reaches the app, so the page has to be still
 * from the start of the task, not from the first touch.
 */
export function usePageTask(
  active: boolean,
  still: boolean,
  leave: () => void,
) {
  const tell = useContext(PageTaskContext);
  const latest = useRef(leave);
  useEffect(() => {
    latest.current = leave;
  });
  useEffect(() => {
    if (!active) return;
    tell({ still, leave: () => latest.current() });
    return () => tell(undefined);
  }, [active, still, tell]);
}
