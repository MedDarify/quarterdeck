import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { messageOf } from "@/lib/problem";

/** Grey shapes where the content will be. */
export const Wait = ({ rows = 1, className }: { rows?: number; className?: string }) => (
  <div role="status" aria-label="Loading" className="grid gap-3">
    {Array.from({ length: rows }, (_, i) => (
      <Skeleton key={i} className={cn("h-12 w-full", className)} />
    ))}
  </div>
);

export const Trouble = ({ error, again }: { error: unknown; again: () => void }) => (
  <div className="grid justify-items-start gap-3 py-10">
    <p role="alert">{messageOf(error)}</p>
    <Button variant="outline" onClick={again}>
      Try again
    </Button>
  </div>
);

/** Nothing is here, and what to do about it. */
export const Empty = ({ title, className, children }: { title: string; className?: string; children?: React.ReactNode }) => (
  <div className={cn("grid justify-items-center gap-1 rounded-xl bg-well px-6 py-12 text-center", className)}>
    <p className="font-semibold">{title}</p>
    <div className="max-w-md text-soft">{children}</div>
  </div>
);

/** A white card on the grey page: a heading, something on the right of it, and the content. */
export function Card({ title, note, right, className, children }: { title: string; note?: React.ReactNode; right?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col rounded-2xl bg-sheet p-5 shadow-card sm:px-6 sm:py-[1.375rem]", className)}>
      <div className="flex min-h-7 items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[1.0625rem]">{title}</h2>
          {note && <p className="mt-0.5 text-sm text-soft">{note}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** The top of every view: what it is, one sentence that says how things are, and what can be done. */
export function Head({ title, children, right }: { title: string; children?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.75rem,3.2vw,2.125rem)] tracking-[-0.035em]">{title}</h1>
        <p className="mt-1 text-base text-soft">{children}</p>
      </div>
      <div className="no-print flex flex-wrap items-center gap-2.5 max-sm:w-full">{right}</div>
    </header>
  );
}

export const Chip = ({ className, ...rest }: React.ComponentProps<"span">) => <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-tint px-2.5 text-[0.8125rem] font-semibold whitespace-nowrap text-tint-ink", className)} {...rest} />;
