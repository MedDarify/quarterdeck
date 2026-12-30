"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import { motion } from "motion/react";
import { Face } from "@/components/face";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { first } from "@/lib/format";
import { useShip } from "@/lib/ship";

/** Everybody, or one person. Press a face to see only their part, and again to see all. */
export function PeoplePick({ who, onChange }: { who?: string; onChange: (id: string | undefined) => void }) {
  const { sellers, person } = useShip();
  const one = person(who);
  return (
    <div role="group" aria-label="Whose deals" className="flex h-11 max-w-full items-center rounded-full bg-sheet pr-1.5 pl-4 shadow-card">
      <button aria-pressed={!who} onClick={() => onChange(undefined)} className="mr-3 flex items-center gap-1 rounded-md font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {one ? first(one.name) : "Everybody"}
        {one && <X className="size-3.5 text-soft" aria-label="Show everybody" />}
      </button>
      <span className="flex">
        {sellers.map((p, i) => (
          <Tooltip key={p.id}>
            <TooltipTrigger
              render={
                <motion.button
                  aria-label={p.name}
                  aria-pressed={who === p.id}
                  onClick={() => onChange(who === p.id ? undefined : p.id)}
                  whileHover={{ y: -4 }}
                  animate={{ scale: who === p.id ? 1.06 : 1 }}
                  transition={{ type: "spring", duration: 0.35, bounce: 0.3 }}
                  className={cn(
                    "relative rounded-full ring-[2.5px] ring-sheet outline-none transition-opacity hover:z-10 focus-visible:z-10 focus-visible:ring-main",
                    i && "-ml-1.5",
                    who && who !== p.id && "opacity-40 hover:opacity-100",
                    who === p.id && "z-10 ring-main",
                  )}
                />
              }
            >
              <Face name={p.name} className="block size-[2.125rem]" />
            </TooltipTrigger>
            <TooltipContent>{p.name}</TooltipContent>
          </Tooltip>
        ))}
      </span>
    </div>
  );
}
