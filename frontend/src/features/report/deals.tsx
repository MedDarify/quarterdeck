"use client";

import Link from "next/link";
import { Face } from "@/components/face";
import { Mark } from "@/components/mark";
import { Card, Chip, Empty, Wait } from "@/components/state";
import { count, first, short, usdShort } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Win } from "@/lib/types";
import { STAGES } from "@/lib/words";
import { needsHand, worryOf } from "@/lib/worry";
import { useDealsQuery } from "@/store/api";

type Item = { id: string; owner: string; name: string; text: string; bad?: boolean; cents: number; note: string };

function Row({ id, owner, name, text, bad, cents, note }: Item) {
  const { set } = useAddress();
  const { person } = useShip();
  const by = person(owner)?.name ?? "";
  return (
    <li className="border-t border-line first:border-0">
      <button onClick={() => set({ deal: id }, "push")} className="group -mx-2.5 my-0.5 flex w-[calc(100%+1.25rem)] items-center gap-3 rounded-lg px-2.5 py-2 text-left outline-none transition-colors hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50">
        <Mark name={name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{name}</span>
          <span className={bad ? "block truncate text-[0.8125rem] text-warn-ink" : "block truncate text-[0.8125rem] text-soft"}>{text}</span>
        </span>
        <span className="text-right">
          <span className="block font-medium">{usdShort(cents)}</span>
          <span className="block text-[0.8125rem] text-soft">{note}</span>
        </span>
        <Face name={by} className="size-7" />
        <span className="sr-only">{first(by)}</span>
      </button>
    </li>
  );
}

/** Open deals that are late or that nobody has talked to, the biggest first. */
export function NeedHand({ who, className }: { who?: string; className?: string }) {
  const { today } = useShip();
  const { data } = useDealsQuery({ who });
  const all = data?.filter(needsHand).sort((a, b) => b.weighted - a.weighted);
  return (
    <Card title="Needs a hand" right={!!all?.length && <Chip className="bg-warn-soft text-warn-ink">{all.length}</Chip>} className={className}>
      {!all ? (
        <div className="mt-4">
          <Wait rows={5} />
        </div>
      ) : all.length ? (
        <>
          <ul className="mt-2 grid flex-1 content-between">
            {all.slice(0, 5).map((d) => (
              <Row key={d.id} id={d.id} owner={d.ownerId} name={d.name} text={worryOf(d, today)} bad={d.late} cents={d.cents} note={STAGES[d.stage]} />
            ))}
          </ul>
          {all.length > 5 && (
            <Link href={`/pipeline?look=list&hand=1${who ? `&who=${who}` : ""}`} className="mt-2 w-fit rounded-sm text-sm font-medium text-tint-ink underline decoration-main/40 underline-offset-4 outline-none hover:decoration-main focus-visible:ring-3 focus-visible:ring-ring/50">
              See all {all.length}
            </Link>
          )}
        </>
      ) : (
        <Empty title="Nothing drifts" className="mt-4 flex-1 content-center">
          Every open deal has a date in the future, and somebody talked to them in the last two weeks.
        </Empty>
      )}
    </Card>
  );
}

export function Biggest({ wins, className }: { wins: Win[]; className?: string }) {
  const all = [...wins].sort((a, b) => b.cents - a.cents).slice(0, 6);
  return (
    <Card title="The biggest wins" right={<span className="pt-0.5 text-sm text-soft">{count(wins.length, "deal")} won</span>} className={className}>
      {all.length ? (
        <ul className="mt-2 grid flex-1 content-between">
          {all.map((w) => (
            <Row key={w.dealId} id={w.dealId} owner={w.ownerId} name={w.name} text={`Won on ${short(w.on)}`} cents={w.cents} note="" />
          ))}
        </ul>
      ) : (
        <Empty title="No deal was won in this quarter" className="mt-4 flex-1 content-center" />
      )}
    </Card>
  );
}
