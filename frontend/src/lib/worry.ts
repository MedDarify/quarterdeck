import { count, near } from "./format";
import type { Deal } from "./types";
import { isOpen } from "./words";

/** After so many days without a word, a deal is quiet. */
const QUIET = 14;

/** An open deal that is late, or that nobody has talked to for too long. */
export const needsHand = (d: Deal) => isOpen(d.stage) && (d.late || d.quiet >= QUIET);
export const worryOf = (d: Deal, today: string) => (d.late ? `Should have closed ${near(d.closesOn, today)}` : `Quiet for ${count(d.quiet, "day")}`);
