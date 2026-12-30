"use client";

import { DndContext, type DragEndEvent, DragOverlay, MouseSensor, pointerWithin, rectIntersection, TouchSensor, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { cn } from "cn";
import { ThumbsDown, Trophy } from "lucide-react";
import { useRef, useState } from "react";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { Money } from "@/components/num";
import { Rise } from "@/components/rise";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LostForm } from "@/features/deal/lost";
import { act } from "@/lib/act";
import { usd } from "@/lib/format";
import { useShip } from "@/lib/ship";
import type { Deal, Stage } from "@/lib/types";
import { OPEN, STAGES } from "@/lib/words";
import { useMoveDealMutation } from "@/store/api";
import { CardFace, DealCard } from "./card";

function Column({ stage, deals, children }: { stage: Stage; deals: Deal[]; children: React.ReactNode }) {
  const { stages } = useShip();
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const chance = stages.find((s) => s.stage === stage)?.chance ?? 0;
  return (
    <section ref={setNodeRef} aria-label={STAGES[stage]} className={cn("flex w-[min(19rem,82vw)] shrink-0 snap-start flex-col rounded-2xl p-2.5 ring-2 transition-colors lg:w-auto lg:shrink", isOver ? "bg-tint ring-main" : "bg-ink/[0.045] ring-transparent dark:bg-sheet/60")}>
      <header className="px-2 pt-1.5 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[1.0625rem]">{STAGES[stage]}</h2>
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-sheet px-1.5 text-[0.8125rem] font-semibold">{deals.length}</span>
          <span className="ml-auto text-[0.8125rem] text-soft" title={`Of a hundred deals at this stage, ${chance} are won`}>
            {chance}% are won
          </span>
        </div>
        <p className="mt-1 text-sm text-soft">
          <Money cents={deals.reduce((s, d) => s + d.cents, 0)} />
        </p>
      </header>
      <ul className="grid min-h-24 flex-1 content-start gap-2.5">{children}</ul>
    </section>
  );
}

function Target({ id, icon: Icon, look, children }: { id: Stage; icon: typeof Trophy; look: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("flex h-16 w-[min(13rem,42vw)] items-center justify-center gap-2.5 rounded-full border-2 border-dashed text-base font-medium transition-all", isOver ? cn("scale-105 border-transparent", look) : "border-white/30 text-white/85")}>
      <Icon className="size-5" />
      {children}
    </div>
  );
}

/** Deals as cards, from the first talk to the terms. Won and lost come up from below while a card is carried. */
export function Board({ deals }: { deals: Deal[] }) {
  const { manager, me } = useShip();
  const [move] = useMoveDealMutation();
  const [carried, carry] = useState<Deal | null>(null);
  const [losing, lose] = useState<Deal | null>(null);
  const sparks = useRef<ClickSparkHandle>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));

  async function go(d: Deal, to: Stage) {
    if (to === d.stage) return;
    if (to === "lost") return lose(d);
    const ok = await act(move({ id: d.id, from: d.stage, to }), to === "won" ? `${d.name} is won. ${usd(d.cents)} is booked.` : undefined);
    if (ok && to === "won") sparks.current?.spark(innerWidth / 2, innerHeight - 90);
  }
  function drop({ over }: DragEndEvent) {
    if (carried && over) void go(carried, over.id as Stage);
    carry(null);
  }

  return (
    <>
      <DndContext
        id="board"
        sensors={sensors}
        collisionDetection={(a) => {
          const under = pointerWithin(a);
          return under.length ? under : rectIntersection(a);
        }}
        onDragStart={({ active }) => carry(deals.find((d) => d.id === active.id) ?? null)}
        onDragEnd={drop}
        onDragCancel={() => carry(null)}
      >
        <div className="no-bar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:snap-none lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-0">
          {OPEN.map((stage) => {
            const here = deals.filter((d) => d.stage === stage).sort((a, b) => a.closesOn.localeCompare(b.closesOn));
            return (
              <Column key={stage} stage={stage} deals={here}>
                {here.map((d) => (
                  <DealCard key={d.id} deal={d} mayMove={manager || d.ownerId === me.id} onMove={(to) => void go(d, to)} />
                ))}
                {!here.length && <li className="grid h-24 place-items-center rounded-xl border-2 border-dashed border-ink/12 text-sm text-soft">No deal is here</li>}
              </Column>
            );
          })}
        </div>
        <Rise show={!!carried} label="Close the deal">
          <Target id="won" icon={Trophy} look="bg-[#00c46f] text-[#04140b]">
            Won
          </Target>
          <Target id="lost" icon={ThumbsDown} look="bg-[#f0532d] text-white">
            Lost
          </Target>
        </Rise>
        <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(.2,.8,.3,1)" }}>{carried && <CardFace deal={carried} lifted />}</DragOverlay>
      </DndContext>
      <div className="pointer-events-none fixed inset-0 z-50" aria-hidden>
        <ClickSpark ref={sparks} sparkColor={["#00a562", "#00c46f", "#ffc72c"]} sparkCount={22} sparkRadius={130} sparkSize={20} className="size-full" />
      </div>
      <Dialog open={!!losing} onOpenChange={(o) => !o && lose(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="sr-only">Why is it lost?</DialogTitle>
          {losing && <LostForm name={losing.name} onBack={() => lose(null)} onLost={(why) => act(move({ id: losing.id, from: losing.stage, to: "lost", why }), `${losing.name} is marked as lost.`)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
