"use client";

import { cn } from "cn";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** A select from a list of words. An empty value is the first line, such as "All kinds". */
export function Pick<V extends string>({
  id,
  value,
  onChange,
  options,
  none,
  label,
  look,
  className,
  ...rest
}: {
  id?: string;
  value: V | "";
  onChange: (v: V | "") => void;
  options: { value: V; label: React.ReactNode }[];
  /** The words for "no choice". Without them a choice has to be made. */
  none?: string;
  label?: string;
  /** "card" lies on the grey page, as a white pill. */
  look?: "card";
  className?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}) {
  const all: { value: V | ""; label: React.ReactNode }[] = [...(none ? [{ value: "" as const, label: none }] : []), ...options];
  return (
    <Select<V | ""> value={value} onValueChange={(v) => onChange(v ?? "")} items={all}>
      <SelectTrigger id={id} aria-label={label} className={cn(look === "card" && "rounded-full bg-sheet pr-3.5 pl-4 font-medium shadow-card", className)} {...rest}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {all.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
