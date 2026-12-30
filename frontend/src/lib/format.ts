/** Everything a person reads: money, days, parts. Money comes as whole cents, days as "2026-12-30". */
const whole = new Intl.NumberFormat("en-US");

export const usd = (cents: number) => {
  const a = Math.abs(cents);
  const rest = a % 100;
  return `${cents < 0 ? "-" : ""}$${whole.format((a - rest) / 100)}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
};
/** Without cents. For sums and forecasts. */
export const usd0 = (cents: number) => usd(Math.round(cents / 100) * 100);
/** "$1.5M", "$54.8K". For narrow places. */
export const usdShort = (cents: number) => {
  const d = Math.abs(cents) / 100;
  const [n, unit] = d >= 999_500 ? [d / 1e6, "M"] : d >= 1000 ? [d / 1e3, "K"] : [d, ""];
  return `${cents < 0 ? "-" : ""}$${n >= 99.95 || !unit ? Math.round(n) : Number(n.toFixed(unit === "M" ? 2 : 1))}${unit}`;
};

/** Hundredths of a percent: 7567 is "76%". */
export const percent = (bp: number) => `${Math.round(bp / 100)}%`;
export const share = (part: number, of: number) => (of > 0 ? Math.round((part / of) * 10_000) : 0);

export const DAY = 86_400_000;
export const toDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** The number of a day, for counting: tomorrow is one more. */
export const dayNumber = (day: string) => Math.floor(Date.parse(day) / DAY);
export const addDays = (day: string, n: number) => toDay(dayNumber(day) + n);

const as = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o });
  return (day: string) => f.format(new Date(day));
};
/** "30 Dec" */
export const short = as({ day: "numeric", month: "short" });
/** "Wed 30 Dec" */
export const weekday = as({ weekday: "short", day: "numeric", month: "short" });
/** "30 December 2026" */
export const long = as({ day: "numeric", month: "long", year: "numeric" });
export const month = as({ month: "long" });

/** "today", "tomorrow", "in 5 days", "3 days ago" */
export const near = (day: string, today: string) => {
  const n = dayNumber(day) - dayNumber(today);
  if (Math.abs(n) > 13) return short(day);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`;
};

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const first = (name: string) => name.split(" ")[0];
