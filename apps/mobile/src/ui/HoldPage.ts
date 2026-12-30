import { createContext, useContext, useEffect } from "react";

/** Stops the page from scrolling, or lets it scroll again. */
export const HoldPageContext = createContext<(held: boolean) => void>(() => {});

/**
 * Keeps the page still while `held` is true. Android starts to scroll before a
 * quick vertical drag reaches the app, so the page has to be still beforehand.
 */
export function useHeldPage(held: boolean) {
  const hold = useContext(HoldPageContext);
  useEffect(() => {
    if (!held) return;
    hold(true);
    return () => hold(false);
  }, [held, hold]);
}
