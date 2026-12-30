import { cn } from "cn";
import { numberOf } from "@/lib/face";

const COLOURS = [["#1d4ed8", "#bfdbfe"], ["#0f9d58", "#d1fadf"], ["#ff6b35", "#ffe3d6"], ["#7c3aed", "#e4d8ff"], ["#29312d", "#fbbf24"], ["#e11d68", "#ffd3e2"], ["#0891b2", "#cffafe"], ["#ca8a04", "#fef3c7"]];
const SHAPES = [
  <path key="0" d="M8 24V8h8a8 8 0 0 1 0 16Z" />,
  <g key="1">
    <circle cx="12" cy="16" r="6" />
    <circle cx="20" cy="16" r="6" opacity=".6" />
  </g>,
  <path key="2" d="m16 7 9 9-9 9-9-9Z" />,
  <path key="3" d="m7 22 6-13 5 8 3-4 5 9Z" />,
  <g key="4">
    <rect x="8" y="8" width="7" height="7" rx="2" />
    <rect x="17" y="17" width="7" height="7" rx="2" />
    <rect x="17" y="8" width="7" height="7" rx="3.5" opacity=".6" />
  </g>,
  <path key="5" d="M16 7a9 9 0 0 1 9 9h-9Zm0 18a9 9 0 0 1-9-9h9Z" />,
];

/** A small sign for a customer, made from the name. It helps to find a line again, nothing more. */
export function Mark({ name, className }: { name: string; className?: string }) {
  const n = numberOf(name);
  const [ground, shape] = COLOURS[n % COLOURS.length];
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-9 shrink-0", className)}>
      <rect width="32" height="32" rx="9" fill={ground} />
      <g fill={shape}>{SHAPES[(n >>> 4) % SHAPES.length]}</g>
    </svg>
  );
}
