import { cn } from "cn";
import type { LeadStatus } from "@/lib/types";
import { STATUS } from "@/lib/words";

/** The dot says the same as the word, for a quick look down the list. */
const LOOK: Record<LeadStatus, [chip: string, dot: string]> = {
  new: ["bg-ink text-sheet", "bg-[#00c46f] dark:bg-[#00a562]"],
  tried: ["bg-amber-soft text-amber-ink", "bg-current"],
  talking: ["bg-tint text-tint-ink", "bg-current"],
  deal: ["bg-tint text-tint-ink", "bg-current"],
  dropped: ["bg-well text-soft", "bg-current opacity-50"],
};
export const StatusMark = ({ status }: { status: LeadStatus }) => (
  <span className={cn("inline-flex h-[1.625rem] shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-[0.8125rem] font-medium whitespace-nowrap", LOOK[status][0])}>
    <span aria-hidden className={cn("size-1.5 rounded-full", LOOK[status][1])} />
    {STATUS[status]}
  </span>
);
