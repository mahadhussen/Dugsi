import { useCallback, useSyncExternalStore } from "react";

/** Room for the open book: two printed pages side by side, large enough to read
 *  from top to bottom, with their meaning beside them. */
const TWO = "(min-width: 1200px) and (min-height: 880px)";
/** The pages alone have the whole width, whatever the height. */
const ALONE = "(min-width: 1024px) and (orientation: landscape)";

/** Whether the book lies open at two pages; otherwise at one. */
export function useTwoPages(alone: boolean): boolean {
  const query = alone ? ALONE : TWO;
  const subscribe = useCallback(
    (cb: () => void) => {
      const q = window.matchMedia(query);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
