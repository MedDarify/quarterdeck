import { Capsules, Ring, Spark } from "@/components/spark";
import { Count, Money } from "@/components/num";
import { addDays, count, dayNumber, short, usd0, usdShort } from "@/lib/format";
import type { Report, Term } from "@/lib/types";

function Figure({ title, value, note, children }: { title: string; value: React.ReactNode; note: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 justify-between gap-3 rounded-2xl bg-sheet px-5 py-5 shadow-card">
      <div className="min-w-0">
        <h2 className="text-sm font-medium tracking-normal text-soft">{title}</h2>
        <p className="mt-2 text-[2rem] leading-none font-semibold tracking-[-0.045em]">{value}</p>
        <p className="mt-2.5 text-[0.8125rem] text-soft">{note}</p>
      </div>
      <div className="self-end">{children}</div>
    </section>
  );
}

const More = ({ n, one = "more", other = "fewer" }: { n: number; one?: string; other?: string }) => (n === 0 ? <b className="text-ink">as many</b> : <b className={n > 0 ? "text-tint-ink" : "text-warn-ink"}>{`${Math.abs(n)} ${n > 0 ? one : other}`}</b>);

/** Four numbers, each with a small drawing of how it came to be. */
export function FourFigures({ r, quarter, now }: { r: Report; quarter: Term; now: boolean }) {
  const before = r.trend.at(-2);
  const decided = r.won + r.lost;
  const start = dayNumber(quarter.starts);
  const weeks = Array.from({ length: Math.ceil(r.days / 7) }, (_, i) => {
    if (i * 7 > r.day) return null;
    const value = r.wins.filter((w) => Math.floor((dayNumber(w.on) - start) / 7) === i).length;
    return { label: `Week from ${short(addDays(quarter.starts, i * 7))}:`, value, text: String(value) };
  });
  const gap = before ? r.average - before.average : 0;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Figure title="Deals won" value={<Count value={r.won} />} note={before ? <><More n={r.won - before.wonByNow} /> {r.won === before.wonByNow ? "as" : "than"} {now ? "by this day last quarter" : "the quarter before"}</> : "The first quarter with deals"}>
        <Capsules points={weeks} />
      </Figure>
      <Figure title="Win rate" value={decided ? <Count value={Math.round((r.won / decided) * 100)} suffix="%" /> : "None"} note={decided ? `${count(r.lost, "deal")} lost` : "No deal is decided yet"}>
        <Ring part={decided ? r.won / decided : 0} />
      </Figure>
      <Figure title="Average deal" value={<Money cents={r.average} />} note={before && r.won ? <>{usdShort(Math.abs(gap))} {gap < 0 ? "less" : "more"} than the quarter before</> : "What a won deal brings"}>
        <Spark className="text-main" points={r.trend.map((p) => ({ label: p.label, value: p.average, text: usd0(p.average) }))} />
      </Figure>
      <Figure title="Days to win" value={<Count value={r.averageDays} />} note={before && r.won ? `${count(before.averageDays, "day")} in the quarter before` : "From the first talk"}>
        <Spark className="text-ink" points={r.trend.map((p) => ({ label: p.label, value: p.averageDays, text: count(p.averageDays, "day") }))} />
      </Figure>
    </div>
  );
}
