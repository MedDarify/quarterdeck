import { cn } from "cn";
import { UserRound } from "lucide-react";
import { faceOf, tintOf } from "@/lib/face";

/** The drawn face of a person. The name stands beside it or is read out by what is around it. */
export function Face({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-block size-8 shrink-0 overflow-hidden rounded-full", className)} style={{ background: tintOf(name) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing of ten kilobytes, nothing to make smaller */}
      <img src={faceOf(name)} alt="" draggable={false} className="size-full" />
    </span>
  );
}

/** Nobody looks after this one yet. */
export const NoFace = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("inline-grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-ink/35 text-soft", className)}>
    <UserRound className="size-1/2" />
  </span>
);
