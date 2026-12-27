import { useEffect, useState } from "react";

/** The current time, null until mounted (the page is built without a clock). */
export function useNow(everyMs = 1000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, everyMs);
    // A phone waking up shows the right time at once, not after the next tick.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [everyMs]);
  return now;
}
