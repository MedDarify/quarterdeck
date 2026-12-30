"use client";

import { cn } from "cn";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { Count, Money } from "@/components/num";
import { first, percent, share, usd0 } from "@/lib/format";
import type { Report } from "@/lib/types";

const TICKS = 47;
const round = (n: number) => Math.round(n * 100) / 100;

/** Half a clock. Bright is booked, half bright is what the forecast adds. */
function Gauge({ r }: { r: Report }) {
  const [on, likely] = [r.booked, r.forecast].map((c) => Math.min(TICKS, Math.round((c / (r.quota || 1)) * TICKS)));
  return (
    <div className="relative mx-auto mt-4 w-full max-w-[21rem]">
      <svg viewBox="0 0 340 176" className="w-full" role="img" aria-label={`${percent(r.reachedBp)} of the quota is booked, and the forecast is ${percent(share(r.forecast, r.quota))}`}>
        {Array.from({ length: TICKS }, (_, i) => {
          const a = Math.PI + (i / (TICKS - 1)) * Math.PI;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          return (
            <motion.line
              key={i}
              x1={round(170 + 122 * c)}
              y1={round(168 + 122 * s)}
              x2={round(170 + 164 * c)}
              y2={round(168 + 164 * s)}
              strokeWidth="6.5"
              strokeLinecap="round"
              className={i < on ? "stroke-hero-lit" : i < likely ? "stroke-[color-mix(in_oklab,var(--hero-lit),var(--hero)_62%)]" : "stroke-hero-dim"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.012, duration: 0.25 }}
            />
          );
        })}
      </svg>
      <p className="absolute inset-x-0 bottom-0 text-center leading-none">
        <Count value={Math.round(r.reachedBp / 100)} suffix="%" className="text-[clamp(2.75rem,4.2vw,3.625rem)] font-semibold tracking-[-0.055em]" />
        <span className="block pt-0.5 text-[0.9375rem] text-hero-soft">of the quota</span>
      </p>
    </div>
  );
}

/** The one black card: how much is booked, and how far that is. */
export function Hero({ r, who, now, className }: { r: Report; who?: string; now: boolean; className?: string }) {
  const more = r.bookedBefore > 0 ? Math.round(((r.booked - r.bookedBefore) / r.bookedBefore) * 100) : null;
  const Arrow = (more ?? 0) < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <section aria-label="Booked" className={cn("flex min-w-0 flex-col rounded-2xl bg-hero p-5 text-on-hero shadow-card sm:p-6", className)}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 className="text-[1.0625rem]">{who ? `${first(who)} booked` : now ? "Booked this quarter" : "Booked"}</h2>
        {more !== null && (
          <span
            title={`${usd0(r.bookedBefore)} ${now ? "on this day last quarter" : "in the quarter before"}`}
            className={cn("inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[0.8125rem] font-semibold", more < 0 ? "bg-warn/22 text-[#ff9c80] dark:text-on-hero" : "bg-hero-lit/18 text-hero-lit dark:text-on-hero")}
          >
            <Arrow className="size-3.5" strokeWidth={2.6} aria-label={more < 0 ? "less than the quarter before" : "more than the quarter before"} />
            {Math.abs(more)}%
          </span>
        )}
      </div>
      <p className="mt-2 text-[clamp(2.375rem,3.5vw,2.875rem)] leading-none font-semibold tracking-[-0.05em]">
        <Money cents={r.booked} />
      </p>
      <div className="my-auto">
        <Gauge r={r} />
      </div>
      <dl className="mt-5 flex justify-between gap-4 border-t border-on-hero/14 pt-4 text-sm">
        <div>
          <dt className="text-hero-soft">{now ? "On course for" : "It came to"}</dt>
          <dd className="text-lg font-semibold tracking-[-0.03em]">
            <Money cents={r.forecast} />
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-hero-soft">Quota</dt>
          <dd className="text-lg font-semibold tracking-[-0.03em]">
            <Money cents={r.quota} />
          </dd>
        </div>
      </dl>
    </section>
  );
}
