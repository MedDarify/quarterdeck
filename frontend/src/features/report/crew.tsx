"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import Link from "next/link";
import { Face } from "@/components/face";
import { Card } from "@/components/state";
import { first, percent, usd0, usdShort } from "@/lib/format";
import { useShip } from "@/lib/ship";
import type { Standing } from "@/lib/types";

/** How far everybody is with their quota, the best first. */
export function Crew({ people, now, className }: { people: Standing[]; now: boolean; className?: string }) {
  const { person } = useShip();
  const best = [...people].sort((a, b) => b.booked - a.booked);
  return (
    <Card title="The team" right={<span className="pt-0.5 text-sm text-soft">Booked of quota</span>} className={className}>
      <ul className="mt-3 grid flex-1 content-evenly gap-1">
        {best.map((p) => {
          const name = person(p.id)?.name ?? "";
          const done = p.booked >= p.quota;
          const wide = (cents: number) => `${Math.min(100, (cents / (p.quota || 1)) * 100)}%`;
          return (
            <li key={p.id}>
              <Link href={`/team?who=${p.id}`} className="-mx-2.5 flex items-center gap-3 rounded-lg px-2.5 py-2 outline-none transition-colors hover:bg-well focus-visible:ring-3 focus-visible:ring-ring/50" title={`${usd0(p.booked)} of ${usd0(p.quota)}`}>
                <Face name={name} className="size-9" />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <span className="truncate font-medium">{first(name)}</span>
                    <span className="text-sm text-soft">{usdShort(p.booked)}</span>
                  </span>
                  <span aria-hidden className="relative mt-1.5 block h-2 overflow-hidden rounded-full bg-groove">
                    {now && <span className="absolute inset-y-0 left-0 rounded-full bg-[color-mix(in_oklab,var(--main),var(--sheet)_66%)]" style={{ width: wide(p.forecast) }} />}
                    <motion.span className={cn("absolute inset-y-0 left-0 rounded-full", done ? "bg-main" : "bg-ink")} initial={{ width: 0 }} animate={{ width: wide(p.booked) }} transition={{ type: "spring", duration: 0.9, bounce: 0 }} />
                  </span>
                </span>
                <b className={cn("w-12 text-right", done && "text-tint-ink")}>{percent(p.reachedBp)}</b>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
