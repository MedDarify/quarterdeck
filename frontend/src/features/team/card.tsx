"use client";

import { cn } from "cn";
import { Face } from "@/components/face";
import { Money } from "@/components/num";
import { Capsules, Ring } from "@/components/spark";
import { addDays, percent, short, usd0, usdShort } from "@/lib/format";
import type { Person, Standing, Term, Work } from "@/lib/types";

const Fact = ({ name, children, soft }: { name: string; children: React.ReactNode; soft: string }) => (
  <div className="min-w-0">
    <dt className={cn("truncate text-[0.8125rem]", soft)}>{name}</dt>
    <dd className="font-semibold whitespace-nowrap">{children}</dd>
  </div>
);

/** One person and their quarter. The one who is furthest with the quota has the black card. */
export function PersonCard({ person: p, standing: s, work, quarter, week, first, onOpen }: { person: Person; standing: Standing; work?: Work; quarter: Term; week: number; first: boolean; onOpen: () => void }) {
  const soft = first ? "text-hero-soft" : "text-soft";
  const talks = work ? work.calls + work.meetings + work.emails : 0;
  return (
    <li
      className={cn(
        "relative flex flex-col rounded-2xl p-5 shadow-card transition-transform duration-300 hover:-translate-y-1 sm:p-6",
        first ? "bg-hero text-on-hero [--main:var(--hero-lit)] [--ring-rest:var(--hero-dim)] [--well:var(--hero-dim)]" : "bg-sheet",
      )}
    >
      <div className="flex items-center gap-3.5">
        <Face name={p.name} className="size-14" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg">{p.name}</h2>
          <p className={cn("truncate text-sm", soft)}>{first ? "Leads the quarter" : p.title}</p>
        </div>
        <Ring part={s.reachedBp / 10_000} size={64} thick={7}>
          <b className="text-sm">{percent(s.reachedBp)}</b>
        </Ring>
      </div>
      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[2rem] leading-none font-semibold tracking-[-0.045em]">
            <Money cents={s.booked} />
          </p>
          <p className={cn("mt-1.5 text-sm", soft)}>of {usd0(s.quota)}</p>
        </div>
        <Capsules className="z-2" points={s.weeks.map((cents, i) => (i > week ? null : { label: `Week from ${short(addDays(quarter.starts, i * 7))}:`, value: cents, text: usdShort(cents) }))} />
      </div>
      <dl className={cn("mt-6 grid grid-cols-3 gap-3 border-t pt-4", first ? "border-on-hero/14" : "border-line")}>
        <Fact name="Won" soft={soft}>
          {s.won} of {s.won + s.lost}
        </Fact>
        <Fact name="Calls and talks" soft={soft}>
          {talks}
        </Fact>
        {s.commission === null ? (
          <Fact name="On course for" soft={soft}>
            {usdShort(s.forecast)}
          </Fact>
        ) : (
          <Fact name="Commission" soft={soft}>
            {usd0(s.commission)}
          </Fact>
        )}
      </dl>
      <button onClick={onOpen} aria-label={`Open ${p.name}`} className="absolute inset-0 z-1 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-main" />
    </li>
  );
}
