/** A sail over the line of the deck. */
export function Sail({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 34" className={className} aria-hidden>
      <rect width="34" height="34" rx="11" fill="var(--ink)" />
      <path d="M10 8v13h13C23 14 17.5 8.5 10 8Z" fill="#00c46f" />
      <path d="M8 25h18" stroke="var(--sheet)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export const Logo = () => (
  <span className="flex items-center gap-2.5 text-[1.1875rem] font-semibold tracking-[-0.035em]">
    <Sail />
    Quarterdeck
  </span>
);
