"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import { Card } from "@/components/state";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { month, usd0, usdShort } from "@/lib/format";
import type { Month } from "@/lib/types";

/** From below: what is certain is solid, and it gets paler the less certain it is. */
const PARTS = [
  { key: "booked", label: "Booked", look: "bg-main" },
  { key: "terms", label: "On terms", look: "hatch" },
  { key: "proposal", label: "Proposal", look: "hatch-thin" },
  { key: "early", label: "Early", look: "bg-groove" },
] as const;

export function Months({ months, now, className }: { months: Month[]; now: boolean; className?: string }) {
  const sum = (m: Month) => m.booked + m.terms + m.proposal + m.early;
  const most = Math.max(1, ...months.map(sum));
  return (
    <Card title="Month by month" note={now ? "Booked, and what is still open" : undefined} className={className}>
      <ul className="mt-5 flex min-h-60 flex-1 justify-around gap-3">
        {months.map((m) => (
          <li key={m.starts} className="flex max-w-24 min-w-0 flex-1 flex-col justify-end text-center">
            <b className="text-base">{usdShort(sum(m))}</b>
            <div className="mt-1.5 flex flex-col-reverse gap-1" style={{ height: `${(sum(m) / most) * 12}rem` }}>
              {PARTS.filter((p) => m[p.key] > 0).map((p) => (
                <Tooltip key={p.key}>
                  <TooltipTrigger
                    render={
                      <motion.span
                        className={cn("block min-h-3 origin-bottom rounded-lg", p.look)}
                        style={{ flexGrow: m[p.key], flexBasis: 0 }}
                        initial={{ scaleY: 0.4, opacity: 0 }}
                        animate={{ scaleY: 1, opacity: 1 }}
                        transition={{ type: "spring", duration: 0.6, bounce: 0.1 }}
                      />
                    }
                  >
                    <span className="sr-only">
                      {p.label}: {usd0(m[p.key])}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {p.label} <b>{usd0(m[p.key])}</b>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
            <span className="mt-2 text-sm text-soft">{month(m.starts)}</span>
          </li>
        ))}
      </ul>
      {now && (
        <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[0.8125rem] text-soft">
          {PARTS.map((p) => (
            <li key={p.key} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-3 rounded-[4px]", p.look)} />
              {p.label}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
