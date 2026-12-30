"use client";

import { cn } from "cn";
import { ArrowDown } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

export type Sort<K extends string> = { by: K; down: boolean };

/** Sorts a list by one of its columns. Pressing the same column again turns it around. */
export function useSorted<T, K extends string>(rows: T[], columns: Record<K, (row: T) => string | number>, start: Sort<NoInfer<K>>) {
  const [sort, setSort] = useState(start);
  const value = columns[sort.by];
  const sorted = [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    return sort.down ? -order : order;
  });
  const press = (by: K) => setSort((s) => (s.by === by ? { by, down: !s.down } : { by, down: typeof columns[by](rows[0]) === "number" }));
  return { sorted, sort, press };
}

export function SortHead<K extends string>({ by, sort, press, right, className, children }: { by: K; sort: Sort<K>; press: (by: K) => void; right?: boolean; className?: string; children: React.ReactNode }) {
  const on = sort.by === by;
  return (
    <th scope="col" aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined} className={cn("p-0 font-normal", right && "text-right", className)}>
      <button onClick={() => press(by)} className={cn("inline-flex h-10 items-center gap-1 rounded-md outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50", on && "font-medium text-ink", right && "flex-row-reverse")}>
        {children}
        <motion.span animate={{ rotate: sort.down ? 0 : 180, opacity: on ? 1 : 0 }} transition={{ duration: 0.2 }}>
          <ArrowDown className="size-3.5" />
        </motion.span>
      </button>
    </th>
  );
}
