"use client";

import { useTheme } from "next-themes";
import { useEffect, useState, useSyncExternalStore } from "react";

/** False on the server and for the first picture, then true. For things only the browser knows. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export function useMedia(query: string) {
  return useSyncExternalStore(
    (again) => {
      const m = matchMedia(query);
      m.addEventListener("change", again);
      return () => m.removeEventListener("change", again);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

/** The value after it has been still for a moment. */
export function useStill<T>(value: T, ms = 350) {
  const [still, set] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => set(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return still;
}

/** For the parts that count with colours or draw on a canvas, and so cannot read the variables of the page. */
export function useInk() {
  const dark = useTheme().resolvedTheme === "dark";
  return dark
    ? { dark, main: "#19cf80", onMain: "#04140b", deep: "#04824d", ink: "#f1f4f1", soft: "#98a19b", page: "#0c0e0d", sheet: "#161918", well: "#222725", tint: "#0f3a26", warn: "#ff8562" }
    : { dark, main: "#00804c", onMain: "#ffffff", deep: "#04502f", ink: "#121513", soft: "#5c635e", page: "#eceeea", sheet: "#ffffff", well: "#eef0ec", tint: "#d9f5e5", warn: "#f0532d" };
}
