"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import { useId } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { smooth } from "@/lib/draw";

type Point = { label: string; value: number; text: string };

/** Zones over a small drawing. The mouse finds the value in them, and a screen reader reads them as a list. */
const Zones = ({ points }: { points: Point[] }) => (
  <ul className="absolute inset-0 flex">
    {points.map((p, i) => (
      <Tooltip key={i}>
        <TooltipTrigger render={<li className="group h-full flex-1 list-none" />}>
          <span className="sr-only">
            {p.label}: {p.text}
          </span>
        </TooltipTrigger>
        <TooltipContent>
          {p.label} <b>{p.text}</b>
        </TooltipContent>
      </Tooltip>
    ))}
  </ul>
);

/** A small line that shows which way something goes. */
export function Spark({ points, className }: { points: Point[]; className?: string }) {
  const id = useId();
  if (points.length < 2) return null;
  const [w, h] = [120, 48];
  const values = points.map((p) => p.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const at = values.map((v, i): [number, number] => [4 + (i / (values.length - 1)) * (w - 10), h - 6 - ((v - low) / (high - low || 1)) * (h - 14)]);
  const line = smooth(at);
  const end = at[at.length - 1];
  return (
    <span className={cn("relative block h-12 w-[7.5rem] shrink-0", className)}>
      <svg viewBox={`0 0 ${w} ${h}`} className="size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.26" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line}L${end[0]},${h}L4,${h}Z`} fill={`url(#${id})`} />
        <motion.path d={line} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: "easeOut" }} />
        <circle cx={end[0]} cy={end[1]} r="3.6" fill="currentColor" />
      </svg>
      <Zones points={points} />
    </span>
  );
}

/** Thin capsules that fill from below. What has no value yet stays an empty capsule. */
export function Capsules({ points, className }: { points: (Point | null)[]; className?: string }) {
  const high = Math.max(1, ...points.map((p) => p?.value ?? 0));
  return (
    <span className={cn("relative flex h-12 shrink-0 gap-1", className)}>
      {points.map((p, i) => (
        <span key={i} aria-hidden className="relative w-[0.4375rem] overflow-hidden rounded-full bg-well">
          {p && (
            <motion.span
              className={cn("absolute inset-x-0 bottom-0 rounded-full", p.value ? "bg-main" : "bg-ink/20")}
              initial={{ height: "0.4375rem" }}
              animate={{ height: `max(0.4375rem, ${(p.value / high) * 100}%)` }}
              transition={{ type: "spring", duration: 0.7, bounce: 0.15, delay: i * 0.02 }}
            />
          )}
        </span>
      ))}
      <Zones points={points.map((p) => p ?? { label: "Still to come", value: 0, text: "" })} />
    </span>
  );
}

/** A part of a whole as a ring. `part` goes from 0 to 1, and more than 1 is a full ring. */
export function Ring({ part, size = 62, thick = 9, className, children }: { part: number; size?: number; thick?: number; className?: string; children?: React.ReactNode }) {
  const r = (size - thick) / 2;
  return (
    <span className={cn("relative grid shrink-0 place-items-center text-main", className)} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-rest, var(--well))" strokeWidth={thick} />
        {part > 0 && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={thick}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: Math.min(1, part) }}
            transition={{ type: "spring", duration: 1, bounce: 0 }}
          />
        )}
      </svg>
      {children}
    </span>
  );
}
