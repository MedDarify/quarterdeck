"use client";

import { CalendarDays } from "lucide-react";
import { Pick } from "@/components/pick";
import { useShip } from "@/lib/ship";

/** The quarter in the address, or the one we are in. */
export function useQuarter(get: (k: string) => string | undefined) {
  const { quarters } = useShip();
  return quarters.find((q) => q.starts === get("quarter")) ?? quarters[0];
}

export function QuarterPick({ value, onChange }: { value: string; onChange: (starts: string | undefined) => void }) {
  const { quarters } = useShip();
  return (
    <Pick
      label="Quarter"
      look="card"
      value={value}
      onChange={(v) => onChange(v === quarters[0].starts ? undefined : v || undefined)}
      options={quarters.map((q, i) => ({
        value: q.starts,
        label: (
          <span className="flex items-center gap-2">
            <CalendarDays className="size-4 text-soft" />
            {q.label}
            <span className="font-normal text-soft in-data-[slot=select-value]:hidden">{i ? q.span : "now"}</span>
          </span>
        ),
      }))}
    />
  );
}
