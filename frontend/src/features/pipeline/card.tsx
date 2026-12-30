"use client";

import { useDraggable } from "@dnd-kit/core";
import { cn } from "cn";
import { CalendarDays, Clock3, CornerDownRight, Ellipsis, ThumbsDown, Trophy } from "lucide-react";
import { Face } from "@/components/face";
import { Mark } from "@/components/mark";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { count, first, near, usd0, usdShort } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Deal, Stage } from "@/lib/types";
import { OPEN, SEGMENTS, STAGES } from "@/lib/words";

const chip = "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap";

/** How a card looks. The one that is carried looks the same, only lifted. */
export function CardFace({ deal: d, lifted, menu }: { deal: Deal; lifted?: boolean; menu?: React.ReactNode }) {
  const { person, today } = useShip();
  const owner = person(d.ownerId);
  return (
    <div className={cn("rounded-xl bg-sheet p-3.5 text-left", lifted ? "rotate-[2.5deg] cursor-grabbing shadow-lift ring-2 ring-main" : "shadow-card")}>
      <div className="flex items-start gap-2.5">
        <Mark name={d.name} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{d.name}</p>
          <p className="truncate text-[0.8125rem] text-soft">
            {SEGMENTS[d.segment]} in {d.city}
          </p>
        </div>
        {menu}
      </div>
      <p className="mt-3 text-xl leading-none font-semibold tracking-[-0.035em]">{usd0(d.cents)}</p>
      <p className={cn("mt-2.5 flex gap-1.5 text-[0.8125rem] leading-snug", !d.nextStep && "text-soft")}>
        <CornerDownRight className="mt-px size-3.5 shrink-0 text-soft" aria-hidden />
        <span className="line-clamp-2">{d.nextStep || "Nothing is planned"}</span>
      </p>
      <div className="mt-3 flex items-center gap-1.5">
        <span className={cn(chip, d.late ? "bg-warn-soft text-warn-ink" : "bg-well text-soft")}>
          <CalendarDays className="size-3" aria-hidden />
          {d.late ? `Late, ${near(d.closesOn, today)}` : near(d.closesOn, today)}
        </span>
        {d.quiet >= 14 && (
          <span className={cn(chip, "bg-amber-soft text-amber-ink")} title={`Nobody wrote anything down for ${count(d.quiet, "day")}`}>
            <Clock3 className="size-3" aria-hidden />
            {d.quiet} days quiet
          </span>
        )}
        {owner && <Face name={owner.name} className="ml-auto size-7" />}
        <span className="sr-only">{owner && first(owner.name)}</span>
      </div>
    </div>
  );
}

/** A deal on the board. It can be dragged, and the menu does the same for the keyboard. */
export function DealCard({ deal: d, mayMove, onMove }: { deal: Deal; mayMove: boolean; onMove: (to: Stage) => void }) {
  const { set } = useAddress();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: d.id, disabled: !mayMove });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      className={cn("relative touch-manipulation rounded-xl transition-opacity select-none [-webkit-touch-callout:none]", mayMove ? "cursor-grab" : "cursor-pointer", isDragging && "opacity-35")}
      onClick={() => set({ deal: d.id }, "push")}
    >
      <button className="peer absolute inset-0 z-1 cursor-[inherit] rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring" aria-label={`Open ${d.name}, ${usdShort(d.cents)}`} />
      <CardFace
        deal={d}
        menu={
          mayMove && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    aria-label={`Move ${d.name}`}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="relative z-2 -mt-1.5 -mr-1.5 grid size-8 cursor-pointer place-items-center rounded-full text-soft outline-none hover:bg-well hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-well"
                  />
                }
              >
                <Ellipsis className="size-[1.125rem]" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Move to</DropdownMenuLabel>
                  {OPEN.filter((s) => s !== d.stage).map((s) => (
                    <DropdownMenuItem key={s} onClick={() => onMove(s)}>
                      {STAGES[s]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onMove("won")}>
                  <Trophy className="text-main" />
                  Won
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onMove("lost")}>
                  <ThumbsDown className="text-warn" />
                  Lost
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
    </li>
  );
}
