"use client";

import { cn } from "cn";
import { Plus, Printer } from "lucide-react";
import Link from "next/link";
import { PeoplePick } from "@/components/people-pick";
import { QuarterPick, useQuarter } from "@/components/quarter-pick";
import { Head, Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { count, first, percent, share } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Report as Figures } from "@/lib/types";
import { useReportQuery } from "@/store/api";
import { Crew } from "./crew";
import { Biggest, NeedHand } from "./deals";
import { FourFigures } from "./figures";
import { Hero } from "./hero";
import { Months } from "./months";
import { Way } from "./way";
import { WhoBuys } from "./who-buys";

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

/** How things are, in one sentence. */
function Sentence({ r, who, label }: { r: Figures; who?: string; label: string }) {
  const left = r.days - r.day;
  const name = who ? first(who) : "The team";
  if (left <= 0) return `${name} reached ${percent(r.reachedBp)} of the quota in ${label}.`;
  if (r.booked >= r.quota) return `${name} has the quota, with ${count(left, "day")} to go.`;
  return `${name} is on course for ${percent(share(r.forecast, r.quota))} of the quota, with ${count(left, "day")} to go.`;
}

export function Report() {
  const { get, set } = useAddress();
  const { me, quarters, person } = useShip();
  const quarter = useQuarter(get);
  const now = quarter === quarters[0];
  const who = get("who");
  const name = person(who)?.name;
  const { data: r, error, isFetching, refetch } = useReportQuery({ quarter: quarter.starts, who });
  const paper = new URLSearchParams({ paper: "report", ...(!now && { quarter: quarter.starts }), ...(who && { who }) });

  return (
    <div className="grid gap-4">
      <Head
        title={`${greeting()}, ${first(me.name)}`}
        right={
          <>
            <PeoplePick who={who} onChange={(v) => set({ who: v })} />
            <QuarterPick value={quarter.starts} onChange={(v) => set({ quarter: v })} />
            <Link href={`/papers?${paper}`} aria-label="Print the report" title="Print the report" className={buttonVariants({ variant: "card", size: "icon" })}>
              <Printer className="size-[1.125rem]" />
            </Link>
            <Button onClick={() => set({ new: "deal" }, "push")} className="max-sm:ml-auto">
              <Plus strokeWidth={2.4} />
              New deal
            </Button>
          </>
        }
      >
        {r ? <Sentence r={r} who={name} label={quarter.label} /> : "\u00a0"}
      </Head>
      {r ? (
        <div className={cn("mt-2 grid gap-4 transition-opacity lg:grid-cols-12", isFetching && "opacity-70")}>
          <Hero r={r} who={name} now={now} className="lg:col-span-5 xl:col-span-4" />
          <Way r={r} quarter={quarter} who={who} className="lg:col-span-7 xl:col-span-8" />
          <div className="lg:col-span-12">
            <FourFigures r={r} quarter={quarter} now={now} />
          </div>
          <Months months={r.months} now={now} className="lg:col-span-6 xl:col-span-4" />
          <Crew people={r.people} now={now} className="lg:col-span-6 xl:col-span-4" />
          {now ? <NeedHand who={who} className="lg:col-span-12 xl:col-span-4" /> : <Biggest wins={r.wins} className="lg:col-span-12 xl:col-span-4" />}
          <div className="lg:col-span-12">
            <WhoBuys segments={r.segments} now={now} />
          </div>
        </div>
      ) : error ? (
        <Trouble error={error} again={refetch} />
      ) : (
        <div className="mt-2 grid gap-4 *:rounded-2xl lg:grid-cols-12">
          <Wait className="h-[27rem] rounded-2xl" />
        </div>
      )}
    </div>
  );
}
