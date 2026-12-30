"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * What is open and how it is filtered stands in the address, so a link shows somebody else the same thing. The address is
 * changed without asking the server again: Next.js follows the history of the browser.
 */
export function useAddress() {
  const params = useSearchParams();
  const path = usePathname();
  const set = useCallback(
    (change: Record<string, string | null | undefined>, how: "push" | "replace" = "replace") => {
      const next = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(change)) if (v) next.set(k, v); else next.delete(k);
      const text = next.toString();
      window.history[how === "push" ? "pushState" : "replaceState"](null, "", text ? `${path}?${text}` : path);
    },
    [path],
  );
  return { get: (k: string) => params.get(k) ?? undefined, set };
}
