"use client";

import { CartesianGrid, ComposedChart, Line, Area, ReferenceDot, ReferenceLine, XAxis, YAxis } from "recharts";
import { Card } from "@/components/state";
import { type ChartConfig, ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { dayNumber, month, short, toDay, usd0, usdShort } from "@/lib/format";
import { faceOf, tintOf } from "@/lib/face";
import { useMedia } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Report, Term, Win } from "@/lib/types";
import { daily, expected, steps, standOut } from "./chart";

const LINES = { line: { label: "Booked", color: "var(--main)" }, ahead: { label: "Forecast", color: "var(--ink)" } } satisfies ChartConfig;
/** `line` and `ahead` are what is drawn: every third day, so the way is a line and not a stair. The bubble tells every day exactly. */
type Day = { day: number; booked?: number; likely?: number; all?: number; line?: number; ahead?: number; wins: Win[] };

function Bubble({ active, payload, quarter, r }: { active?: boolean; payload?: readonly { payload?: unknown }[]; quarter: Term; r: Report }) {
  const d = payload?.[0]?.payload as Day | undefined;
  if (!active || !d) return null;
  const start = dayNumber(quarter.starts);
  const today = d.day === r.day;
  const more = r.booked - r.bookedBefore;
  return (
    <div className="max-w-64 rounded-xl bg-ink px-4 py-3 text-[0.8125rem] leading-snug text-sheet shadow-lift">
      <p className="text-[0.9375rem] font-semibold">
        {today ? "Today" : short(toDay(start + d.day))}, {usd0(d.booked ?? d.likely ?? 0)}
      </p>
      {today && r.bookedBefore > 0 && !d.wins.length && (
        <p className="opacity-70">
          {usdShort(Math.abs(more))} {more < 0 ? "less" : "more"} than this day last quarter
        </p>
      )}
      {d.booked === undefined && d.all !== undefined && <p className="opacity-70">{usd0(d.all)} if every open deal is won</p>}
      {d.wins.map((w) => (
        <p key={w.dealId} className="mt-0.5 flex justify-between gap-4">
          <span className="truncate opacity-70">{w.name}</span> {usdShort(w.cents)}
        </p>
      ))}
    </div>
  );
}

/** How the money came in day by day, and where it goes from today. */
export function Way({ r, quarter, who, className }: { r: Report; quarter: Term; who?: string; className?: string }) {
  const { set } = useAddress();
  const { person } = useShip();
  const small = useMedia("(max-width: 40rem)");
  const start = dayNumber(quarter.starts);
  const past = daily(quarter, r);
  const now = r.day < r.days;
  const high = Math.max(r.quota, r.forecast, r.booked);
  const top = high * (small ? 1.2 : 1.12);
  const biggest = standOut(r.wins, start, small ? 13 : 7, small ? 3 : 5);
  const last = past.length - 1;
  const data: Day[] = past.map((p) => ({ ...p, ...((p.day % 3 === 0 || p.day === last || biggest.some((b) => b.day === p.day)) && { line: p.booked }), ...(now && p.day === r.day && { likely: p.booked, ahead: p.booked }) }));
  if (now)
    for (let day = r.day + 1; day < r.days; day++) {
      const a = expected(quarter, r.ahead, day);
      if (a) data.push({ day, likely: a.likely, all: a.all, ...(((day - r.day) % 3 === 0 && day < r.days - 3) || day === r.days - 1 ? { ahead: a.likely } : {}), wins: [] });
    }
  const months = r.months.map((m) => dayNumber(m.starts) - start);

  return (
    <Card
      title={now ? "The way to the quota" : "How the money came in"}
      note={
        <>
          {r.neededAWeek !== null && now && <>Book {usd0(r.neededAWeek)} a week to get there. </>}
          {!!biggest.length && (who ? "The marks are the biggest wins." : "Each face is one of the biggest wins.")}
        </>
      }
      right={
        <ul className="flex shrink-0 gap-4 pt-0.5 text-sm max-sm:hidden">
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-1 w-[1.125rem] rounded-full bg-main" />
            Booked
          </li>
          {now && (
            <li className="flex items-center gap-2">
              <span aria-hidden className="w-[1.125rem] border-t-[3px] border-dotted border-ink" />
              Forecast
            </li>
          )}
        </ul>
      }
      className={className}
    >
      <ChartContainer config={LINES} className="mt-3 aspect-auto h-72 w-full lg:h-auto lg:min-h-72 lg:flex-1">
        <ComposedChart data={data} margin={{ top: 12, right: 14, left: 0, bottom: 0 }} accessibilityLayer>
          <defs>
            <linearGradient id="way" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--main)" stopOpacity="0.3" />
              <stop offset="1" stopColor="var(--main)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--line)" syncWithTicks />
          <YAxis width={60} domain={[0, top]} ticks={[0, ...steps(top)]} tickLine={false} axisLine={false} tickMargin={10} fontSize={13} tickFormatter={(v: number) => usdShort(v)} />
          <XAxis dataKey="day" type="number" domain={[0, r.days - 1]} ticks={months} tickLine={false} axisLine={false} tickMargin={8} fontSize={13} tickFormatter={(d: number) => month(toDay(start + d))} tick={{ textAnchor: "start" }} />
          <ReferenceLine y={r.quota} stroke="var(--ink)" strokeWidth={1.6} strokeDasharray="0.1 6" strokeLinecap="round" label={{ value: "Quota", position: "insideTopLeft", dy: -22, fill: "var(--ink)", fontSize: 13, fontWeight: 600 }} />
          <ChartTooltip cursor={{ stroke: "var(--ink)", strokeOpacity: 0.3, strokeDasharray: "3 4" }} defaultIndex={small ? undefined : last} content={(p) => <Bubble {...p} quarter={quarter} r={r} />} />
          <Area dataKey="line" connectNulls type="monotone" stroke="var(--main)" strokeWidth={3.5} strokeLinecap="round" fill="url(#way)" animationDuration={900} activeDot={{ r: 6, fill: "var(--sheet)", stroke: "var(--main)", strokeWidth: 3.5 }} />
          {now && <Line dataKey="ahead" connectNulls type="monotone" stroke="var(--ink)" strokeWidth={3} strokeDasharray="0.1 7" strokeLinecap="round" dot={false} isAnimationActive={false} activeDot={{ r: 5, fill: "var(--ink)", stroke: "var(--sheet)", strokeWidth: 2 }} />}
          {now && <ReferenceDot x={r.day} y={r.booked} r={6.5} fill="var(--sheet)" stroke="var(--main)" strokeWidth={4} />}
          {now && <ReferenceDot x={r.days - 1} y={data[data.length - 1].likely ?? r.forecast} r={6} fill="var(--ink)" stroke="none" />}
          {biggest.map(({ win, day }) => {
            const name = person(win.ownerId)?.name ?? "";
            return (
              <ReferenceDot
                key={win.dealId}
                x={day}
                y={past[day]?.booked}
                shape={({ cx = 0, cy = 0 }: { cx?: number; cy?: number }) => (
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`${name} won ${win.name} for ${usd0(win.cents)}`}
                    className="cursor-pointer outline-none transition-transform duration-200 [transform-box:fill-box] [transform-origin:50%_100%] hover:scale-110 focus-visible:scale-115"
                    onClick={() => set({ deal: win.dealId }, "push")}
                    onKeyDown={(e) => e.key === "Enter" && set({ deal: win.dealId }, "push")}
                  >
                    <line x1={cx} x2={cx} y1={cy} y2={cy - 24} stroke="var(--main)" strokeWidth="1.6" />
                    <circle cx={cx} cy={cy - 42} r="18.5" fill="var(--main)" />
                    <circle cx={cx} cy={cy - 42} r="16" fill={tintOf(name)} />
                    <image href={faceOf(name)} x={cx - 16} y={cy - 58} width="32" height="32" style={{ clipPath: "circle(50%)" }} />
                  </g>
                )}
              />
            );
          })}
        </ComposedChart>
      </ChartContainer>
    </Card>
  );
}
