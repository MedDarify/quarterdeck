"use client";

import { cn } from "cn";
import { Face } from "@/components/face";
import { Mark } from "@/components/mark";
import { SortHead, useSorted } from "@/components/sorted";
import { Chip } from "@/components/state";
import { count, dayNumber, first, near, usd0, usdShort } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Deal, Stage } from "@/lib/types";
import { isOpen, SEGMENTS, STAGES } from "@/lib/words";

const ORDER: Stage[] = ["talk", "survey", "proposal", "terms", "won", "lost"];
const LOOK: Record<Stage, string> = { talk: "bg-well text-soft", survey: "bg-well text-ink", proposal: "bg-amber-soft text-amber-ink", terms: "bg-tint text-tint-ink", won: "bg-go text-on-go", lost: "bg-warn-soft text-warn-ink" };
const COLUMNS = {
  name: (d: Deal) => d.name,
  stage: (d: Deal) => ORDER.indexOf(d.stage),
  cents: (d: Deal) => d.cents,
  weighted: (d: Deal) => d.weighted,
  closes: (d: Deal) => dayNumber(d.closedOn ?? d.closesOn),
};

/** The same deals as lines, to sort and compare. */
export function List({ deals }: { deals: Deal[] }) {
  const { set } = useAddress();
  const { person, today } = useShip();
  const { sorted, sort, press } = useSorted(deals, COLUMNS, { by: "weighted", down: true });
  const head = { sort, press };
  return (
    <table className="w-full border-separate border-spacing-0">
      <thead className="text-left text-[0.8125rem] text-soft">
        <tr>
          <SortHead by="name" className="pl-4 md:pl-5" {...head}>
            Customer
          </SortHead>
          <SortHead by="stage" className="max-md:hidden" {...head}>
            Stage
          </SortHead>
          <th scope="col" className="font-normal max-lg:hidden">
            What comes next
          </th>
          <SortHead by="cents" right className="md:pr-6" {...head}>
            Worth
          </SortHead>
          <SortHead by="weighted" right className="pr-6 max-xl:hidden" {...head}>
            Likely
          </SortHead>
          <SortHead by="closes" className="max-md:hidden" {...head}>
            Closes
          </SortHead>
          <th scope="col" className="font-normal max-md:sr-only">
            With
          </th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((d) => {
          const owner = person(d.ownerId);
          const cell = "h-[4.25rem] border-t border-line py-2.5 align-middle transition-colors group-hover:bg-well";
          return (
            <tr key={d.id} onClick={() => set({ deal: d.id }, "push")} className="group cursor-pointer">
              <td className={cn(cell, "pr-4 pl-4 max-md:w-full max-md:max-w-0 md:pl-5")}>
                <span className="flex items-center gap-3">
                  <Mark name={d.name} />
                  <span className="min-w-0">
                    <button className="block max-w-full truncate text-left font-medium outline-none group-hover:underline group-hover:underline-offset-4 focus-visible:underline focus-visible:underline-offset-4">{d.name}</button>
                    <span className="block truncate text-[0.8125rem] text-soft">
                      {SEGMENTS[d.segment]} in {d.city}
                    </span>
                    <span className="mt-1.5 flex items-center gap-2 text-[0.8125rem] text-soft md:hidden">
                      <Chip className={LOOK[d.stage]}>{STAGES[d.stage]}</Chip>
                      <span className={cn(d.late && "text-warn-ink")}>{near(d.closedOn ?? d.closesOn, today)}</span>
                    </span>
                  </span>
                </span>
              </td>
              <td className={cn(cell, "pr-4 max-md:hidden")}>
                <Chip className={LOOK[d.stage]}>{STAGES[d.stage]}</Chip>
              </td>
              <td className={cn(cell, "w-[30%] max-w-0 pr-8 max-lg:hidden")}>
                <span className={cn("block truncate", !d.nextStep && "text-soft")}>{d.lostWhy ?? (d.nextStep || (isOpen(d.stage) ? "Nothing is planned" : ""))}</span>
                {isOpen(d.stage) && <span className={cn("block text-[0.8125rem]", d.quiet >= 14 ? "text-warn-ink" : "text-soft")}>{d.quiet ? `Quiet for ${count(d.quiet, "day")}` : "Talked today"}</span>}
              </td>
              <td className={cn(cell, "text-right font-medium whitespace-nowrap max-md:pl-3 md:pr-6")} title={usd0(d.cents)}>
                {usdShort(d.cents)}
              </td>
              <td className={cn(cell, "pr-6 text-right whitespace-nowrap text-soft max-xl:hidden")}>{usdShort(d.weighted)}</td>
              <td className={cn(cell, "pr-4 text-sm whitespace-nowrap max-md:hidden", d.late ? "text-warn-ink" : "text-soft")}>{near(d.closedOn ?? d.closesOn, today)}</td>
              <td className={cn(cell, "pr-5 max-md:pl-3")}>
                <span className="flex items-center gap-2 whitespace-nowrap">
                  {owner && <Face name={owner.name} className="size-7" />}
                  <span className="text-sm max-xl:sr-only">{owner && first(owner.name)}</span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
