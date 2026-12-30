"use client";

import { cn } from "cn";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { QuarterPick, useQuarter } from "@/components/quarter-pick";
import { Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/features/drawer";
import { count, first } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import { useReportQuery, useWorkQuery } from "@/store/api";
import { PersonCard } from "./card";
import { NewPersonForm } from "./new";
import { PersonSheet } from "./person";
import { Week } from "./week";

export function Team() {
  const { get, set } = useAddress();
  const { quarters, person, manager } = useShip();
  const quarter = useQuarter(get);
  const now = quarter === quarters[0];
  const { data: r, error, isFetching, refetch } = useReportQuery({ quarter: quarter.starts });
  const { data: work = [] } = useWorkQuery({ quarter: quarter.starts });
  const best = [...(r?.people ?? [])].sort((a, b) => b.reachedBp - a.reachedBp);
  const there = best.filter((p) => p.booked >= p.quota).length;
  const names = best.flatMap((s) => person(s.id) ?? []);

  // A deal that is opened from here lies on top. The person is back when it is closed.
  const who = get("deal") ? undefined : get("who");
  const [last, setLast] = useState(who); // stays while the panel slides away
  if (who && who !== last) setLast(who);
  const [one, standing] = [person(last), best.find((s) => s.id === last)];

  return (
    <div className="grid gap-4">
      <Head
        title="Team"
        right={
          <>
            <QuarterPick value={quarter.starts} onChange={(v) => set({ quarter: v })} />
            {manager && (
              <Button onClick={() => set({ new: "person" }, "push")} className="max-sm:ml-auto">
                <UserPlus />
                New person
              </Button>
            )}
          </>
        }
      >
        {!r
          ? "\u00a0"
          : there
            ? `${there === best.length ? "Everybody" : names.slice(0, there).map((p) => first(p.name)).join(there === 2 ? " and " : ", ")} ${there === 1 || there === best.length ? "has" : "have"} the quota.`
            : `Nobody has the quota ${now ? `yet, with ${count(r.days - r.day, "day")} to go` : `in ${quarter.label}`}.`}
      </Head>
      {r ? (
        <>
          <ul className={cn("mt-2 grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3", isFetching && "opacity-70")}>
            {best.map((s, i) => {
              const p = person(s.id);
              return p && <PersonCard key={s.id} person={p} standing={s} work={work.find((w) => w.id === s.id)} quarter={quarter} week={Math.floor(Math.min(r.day, r.days - 1) / 7)} first={i === 0 && s.booked > 0} onOpen={() => set({ who: s.id }, "push")} />;
            })}
          </ul>
          <Week people={names} work={work} />
        </>
      ) : error ? (
        <Trouble error={error} again={refetch} />
      ) : (
        <Wait rows={2} className="h-64 rounded-2xl" />
      )}
      <Drawer title={one?.name ?? "Person"} open={!!who && !!standing} onClose={() => set({ who: null })}>
        {one && standing && <PersonSheet key={`${one.id}${quarter.starts}`} person={one} standing={standing} quarter={quarter} now={now} />}
      </Drawer>
      <Drawer title="A new person" open={manager && get("new") === "person"} onClose={() => set({ new: null })}>
        <NewPersonForm onDone={() => set({ new: null })} />
      </Drawer>
    </div>
  );
}
