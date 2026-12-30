import { cn } from "cn";
import type { Block, Paper } from "@/lib/types";

function Table({ heads, rows, sums }: Extract<Block, { kind: "table" }>) {
  return (
    <table className="w-full border-collapse text-[0.8125em]">
      <thead>
        <tr className="border-b border-line text-[0.92em] text-soft">
          {heads.map((h, i) => (
            <th key={i} className={cn("py-1.5 font-normal", h.right ? "pl-4 text-right" : "pr-3 text-left")}>
              {h.text}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[...rows.map((cells) => ({ cells, sum: false })), ...sums.map((cells) => ({ cells, sum: true }))].map(({ cells, sum }, n) => (
          <tr key={n} className={cn("break-inside-avoid border-b border-line", sum && "font-semibold")}>
            {cells.map((c, i) => (
              <td key={i} className={cn("py-1.5", heads[i]?.right ? "pl-4 text-right whitespace-nowrap" : "pr-3")}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Part({ block: b }: { block: Block }) {
  if (b.kind === "sign")
    return (
      <div className="mt-[4.5em] grid break-inside-avoid grid-cols-2 gap-8 text-[0.75em] text-soft">
        {b.names.map((n) => (
          <p key={n} className="border-t border-ink pt-1.5">
            {n}
          </p>
        ))}
      </div>
    );
  return (
    <section className="mt-[1.9em]">
      <h3 className="mb-2 text-[1em]">{b.title}</h3>
      {b.kind === "table" && <Table {...b} />}
      {b.kind === "bars" && (
        <ul className="grid gap-1.5 text-[0.8125em]">
          {b.bars.map((bar) => (
            <li key={bar.label} className="grid grid-cols-[7em_1fr_auto] @lg:grid-cols-[9em_1fr_9em] items-center gap-3">
              <span className="truncate">{bar.label}</span>
              <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-well">
                <span className="block h-full rounded-full bg-main" style={{ width: `${bar.length / 10}%` }} />
              </span>
              <span className="text-right">{bar.text}</span>
            </li>
          ))}
        </ul>
      )}
      {b.kind === "words" &&
        (b.lines.length ? (
          <ul className="grid gap-1 text-[0.8125em] leading-relaxed">
            {b.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        ) : (
          <div aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-8 border-b border-line" />
            ))}
          </div>
        ))}
    </section>
  );
}

/** A sheet of A4, as it comes out of the printer. Paper stays white at night. */
export function Sheet({ paper: p }: { paper: Paper }) {
  return (
    <article aria-label={p.title} className="paper @container mx-auto w-full max-w-[52rem] rounded-lg bg-white text-ink shadow-lift print:max-w-none print:rounded-none print:shadow-none">
      <div className="flex min-h-[141.4cqw] flex-col p-[max(1.25rem,8.7cqw)] @max-lg:p-5 text-[clamp(0.875rem,2.05cqw,1.0625rem)] print:min-h-[29.6cm] print:p-[1.8cm] print:text-[11pt]">
        <p className="font-semibold">{p.company}</p>
        <h2 className="mt-[1.6em] text-[2.1em] tracking-[-0.035em]">{p.title}</h2>
        <p className="mt-[0.7em] @lg:max-w-[82%] leading-relaxed">{p.intro}</p>
        {!!p.facts.length && (
          <dl className="mt-[1.6em] grid grid-cols-2 gap-x-4 gap-y-3 border-y @lg:flex @lg:justify-between border-line py-[0.8em]">
            {p.facts.map((f) => (
              <div key={f.label} className="min-w-0 flex-1">
                <dt className="text-[0.75em] text-soft">{f.label}</dt>
                <dd className="font-semibold tracking-[-0.02em]">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {p.blocks.map((b, i) => (
          <Part key={i} block={b} />
        ))}
        <p className="mt-auto pt-[3em] text-[0.75em] text-soft">{p.foot}</p>
      </div>
    </article>
  );
}
