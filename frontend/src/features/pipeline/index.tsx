"use client";

import { cn } from "cn";
import { Plus } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import RubberSegment from "@/components/bits/RubberSegment";
import { Find } from "@/components/find";
import { Money } from "@/components/num";
import { PeoplePick } from "@/components/people-pick";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { count, usd0, usdShort } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Deal } from "@/lib/types";
import { isOpen, OPEN, STAGES } from "@/lib/words";
import { needsHand } from "@/lib/worry";
import { useDealsQuery } from "@/store/api";
import { Board } from "./board";
import { List } from "./list";

/** The surer the money, the brighter its part. */
const LIGHT = ["bg-hero-dim", "bg-[color-mix(in_oklab,var(--hero-lit),var(--hero)_65%)]", "bg-[color-mix(in_oklab,var(--hero-lit),var(--hero)_35%)]", "bg-hero-lit"];

/** All open money in one bar, and what the forecast makes of it. */
function Together({ deals }: { deals: Deal[] }) {
  const sum = (of: Deal[]) => of.reduce((s, d) => s + d.cents, 0);
  return (
    <section aria-label="All open deals" className="grid items-center gap-x-10 gap-y-5 rounded-2xl bg-hero p-5 text-on-hero shadow-card sm:px-7 sm:py-6 lg:grid-cols-[auto_1fr_auto]">
      <dl>
        <dt className="text-sm text-hero-soft">On the table</dt>
        <dd className="text-[2rem] leading-tight font-semibold tracking-[-0.045em]">
          <Money cents={sum(deals)} />
        </dd>
      </dl>
      <ul className="flex h-14 min-w-0 gap-1.5 max-lg:order-last max-lg:col-span-full">
        {OPEN.map((stage, i) => {
          const here = deals.filter((d) => d.stage === stage);
          if (!here.length) return null;
          return (
            <Tooltip key={stage}>
              <TooltipTrigger render={<motion.li layout className="flex min-w-3 flex-col justify-end gap-1.5" style={{ flexGrow: sum(here), flexBasis: 0 }} transition={{ type: "spring", duration: 0.6, bounce: 0.1 }} />}>
                <span className="truncate text-[0.8125rem] text-hero-soft">{STAGES[stage]}</span>
                <span className={cn("block h-6 rounded-full", LIGHT[i])}>
                  <span className="sr-only">{usd0(sum(here))}</span>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {STAGES[stage]}, {count(here.length, "deal")} <b>{usdShort(sum(here))}</b>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </ul>
      <dl className="lg:text-right">
        <dt className="text-sm text-hero-soft">The forecast counts on</dt>
        <dd className="text-[2rem] leading-tight font-semibold tracking-[-0.045em] text-hero-lit dark:text-on-hero">
          <Money cents={deals.reduce((s, d) => s + d.weighted, 0)} />
        </dd>
      </dl>
    </section>
  );
}

const SHOW = { open: "Open", won: "Won", lost: "Lost" };

export function Pipeline() {
  const { get, set } = useAddress();
  const { quarters } = useShip();
  const ink = useInk();
  const who = get("who");
  const list = get("look") === "list";
  const hand = !!get("hand");
  const show = (list && !hand && get("show")) || "open";
  const [text, setText] = useState("");
  const { data, error, refetch } = useDealsQuery({ who });
  const words = text.trim().toLowerCase();
  const found = (data ?? []).filter((d) => !words || [d.name, d.contact, d.city, String(d.number)].some((t) => t.toLowerCase().includes(words)));
  const open = found.filter((d) => isOpen(d.stage));
  const worried = open.filter(needsHand);
  const rows = hand ? worried : show === "open" ? open : found.filter((d) => d.stage === show);
  const segment = { trackColor: ink.sheet, textColor: ink.ink, thumbColor: ink.ink, activeTextColor: ink.sheet, radius: 24, size: "lg" as const };

  return (
    <div className="grid gap-4">
      <Head
        title="Pipeline"
        right={
          <>
            <RubberSegment aria-label="How to look at it" items={[{ value: "board", label: "Board" }, { value: "list", label: "List" }]} value={list ? "list" : "board"} onChange={(v) => set({ look: v === "list" ? "list" : null, show: null, ...(v === "board" && { hand: null }) })} {...segment} />
            <div className="max-sm:order-last">
              <PeoplePick who={who} onChange={(v) => set({ who: v })} />
            </div>
            <Button onClick={() => set({ new: "deal" }, "push")} className="max-sm:ml-auto">
              <Plus strokeWidth={2.4} />
              New deal
            </Button>
          </>
        }
      >
        {data ? (worried.length ? `${count(open.length, "deal")} ${open.length === 1 ? "is" : "are"} open, and ${worried.length} of them ${worried.length === 1 ? "needs" : "need"} a hand.` : `${count(open.length, "deal")} ${open.length === 1 ? "is" : "are"} open, and all of them move.`) : "\u00a0"}
      </Head>
      {data ? (
        <>
          <Together deals={open} />
          <div className="flex flex-wrap items-center gap-2.5">
            <Find label="Find a customer or a town" value={text} onChange={setText} className="w-72 max-sm:w-full" />
            {list && (
              <>
                <RubberSegment aria-label="Which deals" items={Object.entries(SHOW).map(([value, label]) => ({ value, label }))} value={hand ? "" : show} onChange={(v) => set({ show: v === "open" ? null : v, hand: null })} {...segment} />
                {show !== "open" && <span className="text-sm text-soft">In {quarters[0].label}</span>}
              </>
            )}
            {(list || worried.length > 0) && (
              <Button variant={hand ? "ink" : "card"} aria-pressed={hand} onClick={() => set(hand ? { hand: null } : { look: "list", hand: "1", show: null })}>
                Needs a hand
                <span className={cn("grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[0.8125rem] font-semibold", hand ? "bg-warn text-[#2b0d04]" : "bg-warn-soft text-warn-ink")}>{worried.length}</span>
              </Button>
            )}
          </div>
          {list ? (
            <section aria-label="The deals" className="overflow-hidden rounded-2xl bg-sheet pt-2 shadow-card">
              {rows.length ? (
                <List key={show} deals={rows} />
              ) : (
                <Empty title={hand ? "Nothing drifts" : "No deal is here"} className="m-4">
                  {words ? `Nothing is called "${text.trim()}".` : hand ? "Every open deal has a date in the future, and somebody talked to them in the last two weeks." : "They show up when a deal is moved."}
                </Empty>
              )}
            </section>
          ) : (
            <Board deals={open} />
          )}
        </>
      ) : error ? (
        <Trouble error={error} again={refetch} />
      ) : (
        <Wait rows={3} className="h-40 rounded-2xl" />
      )}
    </div>
  );
}
