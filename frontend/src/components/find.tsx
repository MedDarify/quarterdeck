import { cn } from "cn";
import { Search, X } from "lucide-react";

/** Finds in what is on the page. It lies on the grey page as a white pill. */
export const Find = ({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) => (
  <label className={cn("flex h-11 items-center gap-2.5 rounded-full bg-sheet pr-1.5 pl-4 shadow-card focus-within:ring-3 focus-within:ring-ring/50", className)}>
    <Search className="size-4 shrink-0 text-soft" aria-hidden />
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-soft [&::-webkit-search-cancel-button]:hidden" />
    {value && (
      <button type="button" aria-label="Clear the search" onClick={() => onChange("")} className="grid size-8 shrink-0 place-items-center rounded-full text-soft outline-none hover:bg-well hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
        <X className="size-4" />
      </button>
    )}
  </label>
);
