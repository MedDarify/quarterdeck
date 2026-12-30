/** The numbers of the front page, in whole dollars. They are made up: a small company two thirds into its quarter. */
export const QUOTA = 1_000_000;
export const TODAY = 60;
export const LAST = 91;
/** The day of the quarter and what was booked by then. */
export const PAST: [day: number, booked: number][] = [[0, 0], [6, 42e3], [9, 96e3], [13, 108e3], [16, 187e3], [21, 194e3], [27, 268e3], [32, 338e3], [35, 421e3], [40, 470e3], [43, 572e3], [48, 580e3], [52, 634e3], [55, 752e3], [58, 790e3], [TODAY, 812e3]];
/** Small deals that come in between. */
const SMALL = 40_000;

export type Answer = "won" | "lost" | undefined;
export const DEALS = [
  { name: "Saffron Residence", owner: "Amina Diallo", worth: 75_300, chance: 0.8, day: 66 },
  { name: "Willow Accounting", owner: "Priya Nair", worth: 58_400, chance: 0.5, day: 73 },
  { name: "Riverside Nursery", owner: "Leo Marchetti", worth: 45_600, chance: 0.5, day: 79 },
  { name: "Skylark School", owner: "Grace Osei", worth: 39_400, chance: 0.3, day: 86 },
];

/** What each deal adds to the forecast: all of it, nothing, or its chance. */
export const adds = (answers: Answer[]) => DEALS.map((d, i) => (answers[i] === "won" ? d.worth : answers[i] === "lost" ? 0 : Math.round(d.worth * d.chance)));
export const ending = (parts: number[]) => PAST[PAST.length - 1][1] + SMALL + parts.reduce((a, b) => a + b, 0);

/** The way from today to the last day, every third day. */
export function ahead(parts: number[]): [day: number, money: number][] {
  const booked = PAST[PAST.length - 1][1];
  const days = Array.from({ length: Math.ceil((LAST - TODAY) / 3) }, (_, i) => TODAY + i * 3).concat(LAST);
  return days.map((day) => [day, booked + (SMALL * (day - TODAY)) / (LAST - TODAY) + parts.reduce((s, p, i) => s + (DEALS[i].day <= day ? p : 0), 0)]);
}
