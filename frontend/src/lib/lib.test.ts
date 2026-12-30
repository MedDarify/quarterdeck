import { describe, expect, it } from "vitest";
import { daily, expected, standOut, steps } from "@/features/report/chart";
import { adds, ahead, type Answer, DEALS, ending, LAST, PAST, QUOTA, TODAY } from "@/features/welcome/ending";
import { smooth } from "./draw";
import { faceOf, numberOf, seedOf, tintOf } from "./face";
import { addDays, count, dayNumber, near, percent, share, usd, usd0, usdShort } from "./format";
import { errorOf, messageOf, otherError } from "./problem";
import { net } from "./sum";
import type { Deal, Term, Win } from "./types";
import { needsHand, worryOf } from "./worry";

describe("money", () => {
  it("shows cents only when there are some", () => {
    expect(usd(4_158_910)).toBe("$41,589.10");
    expect(usd(4_900_00)).toBe("$4,900");
    expect(usd(-5)).toBe("-$0.05");
    expect(usd0(4_158_950)).toBe("$41,590");
  });
  it("is short in narrow places, and never says 1000K", () => {
    expect(usdShort(99_900)).toBe("$999");
    expect(usdShort(5_480_000)).toBe("$54.8K");
    expect(usdShort(99_960_000)).toBe("$1M");
    expect(usdShort(157_544_900)).toBe("$1.58M");
    expect(usdShort(0)).toBe("$0");
  });
  it("comes to the same sum as the back end", () => {
    // The numbers of the test in core/money.rs: half a cent goes up.
    expect(net([{ qty: 4, cents: 490_000 }, { qty: 1, cents: 1_480_000 }, { qty: 55, cents: 6_400 }, { qty: 22, cents: 8_900 }, { qty: 5, cents: 78_000 }], 500)).toEqual({ full: 4_377_800, off: 218_890, total: 4_158_910 });
    expect(net([{ qty: 1, cents: 1 }], 5_000)).toEqual({ full: 1, off: 1, total: 0 });
    expect(net([], 1_000).total).toBe(0);
  });
  it("knows parts of a whole, also of nothing", () => {
    expect(percent(share(40, 65))).toBe("62%");
    expect(share(3, 0)).toBe(0);
  });
});

describe("days", () => {
  it("counts over the end of a year and the change of the clocks", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(dayNumber("2026-11-01") - dayNumber("2026-10-24")).toBe(8);
  });
  it("speaks of days near today", () => {
    const say = (day: string) => near(day, "2026-12-30");
    expect([say("2026-12-30"), say("2026-12-31"), say("2026-12-29"), say("2027-01-04"), say("2026-12-21"), say("2027-02-01")]).toEqual(["today", "tomorrow", "yesterday", "in 5 days", "9 days ago", "1 Feb"]);
    expect([count(1, "day"), count(0, "day"), count(2, "person", "people")]).toEqual(["1 day", "0 days", "2 people"]);
  });
});

describe("the way to the quota", () => {
  const quarter: Term = { starts: "2026-11-01", ends: "2027-01-31", label: "Q4 2026", span: "Nov to Jan" };
  const win = (on: string, cents: number) => ({ on, cents }) as Win;
  it("adds the wins up day by day until today", () => {
    const p = daily(quarter, { wins: [win("2026-11-03", 500), win("2026-11-03", 200), win("2026-11-05", 100)], day: 5, days: 92 });
    expect(p.map((x) => x.booked)).toEqual([0, 0, 700, 700, 800, 800]);
    expect(p[2].wins).toHaveLength(2);
  });
  it("stops at the last day of a quarter that is over", () => {
    const p = daily(quarter, { wins: [win("2027-01-31", 100)], day: 200, days: 92 });
    expect(p).toHaveLength(92);
    expect(p.at(-1)?.booked).toBe(100);
  });
  it("finds what can be there on a day to come", () => {
    const ahead = [{ on: "2026-12-30", cents: 10 }, { on: "2027-01-10", cents: 30 }] as never;
    expect(expected(quarter, ahead, 65)).toMatchObject({ cents: 10 });
    expect(expected(quarter, ahead, 91)).toMatchObject({ cents: 30 });
    expect(expected(quarter, ahead, 3)).toBeUndefined();
  });
  it("draws round steps, and none for nothing", () => {
    expect(steps(2_054_432)).toEqual([500_000, 1_000_000, 1_500_000, 2_000_000]);
    expect(steps(0)).toEqual([]);
  });
  it("keeps the biggest wins that do not touch", () => {
    const wins = [win("2026-11-10", 9), win("2026-11-12", 8), win("2026-12-20", 5), win("2027-01-02", 7)];
    expect(standOut(wins, dayNumber(quarter.starts), 7, 2).map((k) => k.win.cents)).toEqual([9, 7]);
  });
  it("draws a line that never goes above the highest point", () => {
    const line = smooth([[0, 10], [10, 10], [20, 0], [30, 0]]);
    const ys = [...line.matchAll(/-?[\d.]+[ ,](-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(10);
    expect(smooth([[0, 1]])).toBe("");
  });
});

describe("deals that need a hand", () => {
  const deal = (d: Partial<Deal>) => ({ stage: "talk", late: false, quiet: 0, closesOn: "2026-12-21", ...d }) as Deal;
  it("are late or quiet for two weeks, and still open", () => {
    expect([deal({}), deal({ quiet: 13 }), deal({ quiet: 14 }), deal({ late: true }), deal({ stage: "won", quiet: 40 })].map(needsHand)).toEqual([false, false, true, true, false]);
  });
  it("say why", () => {
    expect(worryOf(deal({ late: true, quiet: 20 }), "2026-12-30")).toBe("Should have closed 9 days ago");
    expect(worryOf(deal({ quiet: 19 }), "2026-12-30")).toBe("Quiet for 19 days");
  });
});

describe("faces", () => {
  it("are the same every time", () => {
    expect(numberOf("Zoe Rossi")).toBe(numberOf("Zoe Rossi"));
    expect(seedOf("Priya Nair")).toBe("Mia");
    expect(tintOf("Zoe Rossi")).toMatch(/^#[0-9a-f]{6}$/);
    expect(faceOf("Zoë O'Neil/x")).toBe("/face/Zo%C3%AB%20O'Neil%2Fx");
  });
});

describe("errors", () => {
  const e = { status: 422, message: "Give a day to come.", field: "closesOn" };
  it("stand at their input, and only once", () => {
    expect(errorOf(e, "closesOn")).toBe("Give a day to come.");
    expect(otherError(e, ["closesOn"])).toBeUndefined();
    expect(otherError(e, ["email"])).toBe("Give a day to come.");
    expect(otherError(undefined, ["email"])).toBeUndefined();
    expect(messageOf(new TypeError("x"))).toBe("Something went wrong. Try again.");
  });
});

describe("the front page", () => {
  const end = (...answers: Answer[]) => ending(adds(answers));
  it("counts an open deal by its chance, a won one in full and a lost one not at all", () => {
    expect(adds([undefined, "won", "lost", undefined])).toEqual([60_240, 58_400, 0, 11_820]);
  });
  it("starts short of the quota, and the deals decide it", () => {
    expect(end()).toBeLessThan(QUOTA);
    expect(end("won", "won")).toBeGreaterThan(QUOTA);
    expect(end("lost", "lost", "lost", "lost")).toBeLessThan(end());
  });
  it("draws the line from what is booked today to the sum above it, never down", () => {
    const parts = adds(DEALS.map(() => "won"));
    const line = ahead(parts);
    expect(line[0]).toEqual([TODAY, PAST[PAST.length - 1][1]]);
    expect(line[line.length - 1]).toEqual([LAST, ending(parts)]);
    expect(line.every(([day, money], i) => !i || (day > line[i - 1][0] && money >= line[i - 1][1]))).toBe(true);
  });
});
