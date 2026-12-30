"use client";

import { motion } from "motion/react";
import { smooth } from "@/lib/draw";
import { faceOf, tintOf } from "@/lib/face";
import { usd, usdShort } from "@/lib/format";
import { useMedia } from "@/lib/hooks";
import { ahead, ending, LAST, PAST, QUOTA, TODAY } from "./ending";

/** Who won what made the line jump. */
const PINS: [day: number, name: string][] = [[16, "Amina Diallo"], [35, "Leo Marchetti"], [43, "Priya Nair"], [55, "Tomas Lind"]];

/** What is booked until today, and the way to the last day. */
export function Way({ parts }: { parts: number[] }) {
  const small = useMedia("(max-width: 40rem)");
  const [w, h, left, right] = small ? [340, 250, 0, 16] : [800, 262, 58, 26];
  const [head, foot, top] = [18, 30, 1_110_000];
  const x = (day: number) => left + ((w - left - right) * day) / LAST;
  const y = (money: number) => head + (h - head - foot) * (1 - money / top);
  const past = PAST.map(([d, m]): [number, number] => [x(d), y(m)]);
  const next = ahead(parts).map(([d, m]): [number, number] => [x(d), y(m)]);
  const line = smooth(past);
  const [ex, ey] = next[next.length - 1];
  const over = ending(parts) >= QUOTA;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Booked until today: ${usd(PAST[PAST.length - 1][1] * 100)}. Forecast for the last day: ${usd(Math.round(ending(parts)) * 100)}. The quota is ${usd(QUOTA * 100)}.`} className="w-full overflow-visible text-[13px]">
      <defs>
        <linearGradient id="booked" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--main)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--main)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 250e3, 500e3, 750e3].map((m) => (
        <g key={m}>
          <line x1={left} x2={w - right} y1={y(m)} y2={y(m)} stroke="var(--line)" />
          {!small && (
            <text x={left - 14} y={y(m) + 4} textAnchor="end" fill="var(--soft)">
              {usdShort(m * 100)}
            </text>
          )}
        </g>
      ))}
      {["November", "December", "January"].map((m, i) => (
        <text key={m} x={x([0, 30, 61][i])} y={h - 6} fill="var(--soft)">
          {m}
        </text>
      ))}
      <line x1={left} x2={w - right} y1={y(QUOTA)} y2={y(QUOTA)} stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="0.1 6" strokeLinecap="round" />
      <text x={left} y={y(QUOTA) - 9} fill="var(--ink)" fontWeight="600">
        Quota {usdShort(QUOTA * 100)}
      </text>
      <motion.path d={`${line}L${x(TODAY)},${y(0)}L${x(0)},${y(0)}Z`} fill="url(#booked)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5, duration: 0.6 }} />
      <motion.path d={line} fill="none" stroke="var(--main)" strokeWidth="3.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.8, duration: 1.1, ease: "easeInOut" }} />
      {PINS.filter((_, i) => !small || i % 2).map(([day, name], i) => {
        const [cx, cy] = [x(day), y(PAST.find((p) => p[0] === day)![1])];
        return (
          <motion.g key={name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", duration: 0.5, bounce: 0.4, delay: 1.2 + i * 0.16 }}>
            <line x1={cx} x2={cx} y1={cy} y2={cy - 24} stroke="var(--main)" strokeWidth="1.6" />
            <circle cx={cx} cy={cy - 40} r="17.5" fill="var(--main)" />
            <circle cx={cx} cy={cy - 40} r="15.5" fill={tintOf(name)} />
            <image href={faceOf(name)} x={cx - 15.5} y={cy - 55.5} width="31" height="31" style={{ clipPath: "circle(50%)" }} />
          </motion.g>
        );
      })}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9, duration: 0.4 }}>
        <path d={smooth(next)} fill="none" stroke="var(--ink)" strokeWidth="3" strokeDasharray="0.1 7" strokeLinecap="round" />
        <circle cx={x(TODAY)} cy={past[past.length - 1][1]} r="6.5" fill="var(--sheet)" stroke="var(--main)" strokeWidth="4" />
        <motion.circle key={String(over)} cx={ex} cy={ey} initial={{ r: 8, opacity: 0.6 }} animate={{ r: 30, opacity: 0 }} transition={{ duration: 0.9, ease: "easeOut" }} fill={over ? "var(--main)" : "var(--warn)"} />
        <circle cx={ex} cy={ey} r="8" fill={over ? "var(--main)" : "var(--warn)"} stroke="var(--sheet)" strokeWidth="2.5" />
      </motion.g>
    </svg>
  );
}
