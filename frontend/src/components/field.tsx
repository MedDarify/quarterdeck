import { cn } from "cn";
import { useId } from "react";
import { Label } from "@/components/ui/label";

/** A name, an input, and what is wrong with it. The input gets the id and points to the message. */
export function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, ...(error && { "aria-invalid": true as const }), ...(note && { "aria-describedby": `${id}-note` }) })}
      {note && (
        <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("text-[0.8125rem]", error ? "text-warn-ink" : "text-soft")}>
          {note}
        </p>
      )}
    </div>
  );
}
