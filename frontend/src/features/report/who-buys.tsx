import { Building2, Coffee, GraduationCap, Hotel, Mic } from "lucide-react";
import { Card } from "@/components/state";
import { count, percent, share, usd0, usdShort } from "@/lib/format";
import type { Segment, SegmentSum } from "@/lib/types";
import { SEGMENTS } from "@/lib/words";

const ICONS: Record<Segment, typeof Mic> = { offices: Building2, schools: GraduationCap, restaurants: Coffee, studios: Mic, hotels: Hotel };

/** What each kind of customer brings, and how often they say yes. */
export function WhoBuys({ segments, now }: { segments: SegmentSum[]; now: boolean }) {
  const all = [...segments].sort((a, b) => b.booked - a.booked);
  const most = Math.max(1, ...all.map((s) => s.booked + (now ? s.open : 0)));
  return (
    <Card title="Who buys" note={now ? "Booked, and in hatches what is still open" : undefined}>
      <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
        {all.map((s) => {
          const Icon = ICONS[s.segment];
          const decided = s.won + s.lost;
          return (
            <li key={s.segment} className="min-w-0">
              <p className="flex items-center gap-2 font-medium">
                <Icon className="size-4 text-soft" aria-hidden />
                {SEGMENTS[s.segment]}
                <span className="ml-auto text-sm font-normal text-soft">{decided ? `${percent(share(s.won, decided))} won` : "None decided"}</span>
              </p>
              <span aria-hidden className="mt-2.5 flex h-3.5 gap-0.5">
                {s.booked > 0 && <span className="rounded-full bg-main" style={{ width: `${(s.booked / most) * 100}%` }} />}
                {now && s.open > 0 && <span className="hatch-thin rounded-full" style={{ width: `${(s.open / most) * 100}%` }} />}
              </span>
              <p className="mt-2 text-sm text-soft" title={`${usd0(s.booked)} from ${count(s.won, "deal")}`}>
                <b className="text-base text-ink">{usdShort(s.booked)}</b>
                {now && s.open > 0 && `, ${usdShort(s.open)} open`}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
