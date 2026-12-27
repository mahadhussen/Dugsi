import { useSyncExternalStore } from "react";

/** Room for the open book: two printed pages side by side. */
const WIDE = "(min-width: 1200px)";

function subscribe(cb: () => void): () => void {
  const q = window.matchMedia(WIDE);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
}

export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);
}
