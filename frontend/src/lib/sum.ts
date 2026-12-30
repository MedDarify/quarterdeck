import type { Line } from "./types";

/** What the lines come to. The same sum as money.rs in the back end, which has the last word. */
export function net(lines: Pick<Line, "qty" | "cents">[], discountBp: number) {
  const full = lines.reduce((s, l) => s + l.qty * l.cents, 0);
  const off = Math.floor((full * discountBp + 5_000) / 10_000);
  return { full, off, total: full - off };
}
