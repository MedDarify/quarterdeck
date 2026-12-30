import { dayNumber } from "@/lib/format";
import type { Ahead, Report, Term, Win } from "@/lib/types";

export type Point = { day: number; booked: number; wins: Win[] };

/** What was booked at the end of every day of the quarter, until today. Day 0 is the first. */
export function daily(quarter: Term, r: Pick<Report, "wins" | "day" | "days">): Point[] {
  const start = dayNumber(quarter.starts);
  const last = Math.min(r.day, r.days - 1);
  const points: Point[] = Array.from({ length: last + 1 }, (_, day) => ({ day, booked: 0, wins: [] }));
  for (const w of r.wins) points[Math.min(dayNumber(w.on) - start, last)]?.wins.push(w);
  let total = 0;
  for (const p of points) p.booked = total += p.wins.reduce((s, w) => s + w.cents, 0);
  return points;
}

/** Where the money can be on a day to come: the last point that is not after it. */
export function expected(quarter: Term, ahead: Ahead[], day: number): Ahead | undefined {
  const start = dayNumber(quarter.starts);
  return ahead.findLast((a) => dayNumber(a.on) - start <= day);
}

/** Round steps for the scale of money, at most four or five of them. */
export function steps(top: number): number[] {
  if (top <= 0) return [];
  const rough = top / 5;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((s) => s >= rough)!;
  return Array.from({ length: Math.floor(top / step) }, (_, i) => (i + 1) * step);
}

/** The biggest wins that stand far enough from each other to be drawn, at most `most`. */
export function standOut(wins: Win[], start: number, apart: number, most: number) {
  const kept: { win: Win; day: number }[] = [];
  for (const win of [...wins].sort((a, b) => b.cents - a.cents)) {
    const day = dayNumber(win.on) - start;
    if (kept.length < most && kept.every((k) => Math.abs(k.day - day) >= apart)) kept.push({ win, day });
  }
  return kept;
}
