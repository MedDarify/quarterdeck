"use client";

import { Plus, Trash2 } from "lucide-react";
import ScrubField from "@/components/bits/ScrubField";
import { MoneyInput } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usd } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useShip } from "@/lib/ship";
import type { Line } from "@/lib/types";
import { net } from "@/lib/sum";

/** The products of a deal. The names of the price list are offered, and bring their price with them. */
export function LinesEditor({ lines, discountBp, onChange }: { lines: Line[]; discountBp: number; onChange: (v: { lines: Line[]; discountBp: number }) => void }) {
  const { products, manager } = useShip();
  const ink = useInk();
  const put = (i: number, change: Partial<Line>) => onChange({ discountBp, lines: lines.map((l, n) => (n === i ? { ...l, ...change } : l)) });
  const { full, off, total } = net(lines, discountBp);
  return (
    <div className="grid gap-3">
      <datalist id="price-list">
        {products.map((p) => (
          <option key={p.name} value={p.name}>
            {usd(p.cents)}
          </option>
        ))}
      </datalist>
      <ul className="grid gap-3">
        {lines.map((l, i) => (
          <li key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-2.5 sm:grid-cols-[minmax(0,1fr)_5rem_8.5rem_auto] sm:border-0 sm:p-0">
            <Input
              aria-label={`Product ${i + 1}`}
              list="price-list"
              placeholder="Pick or type a product"
              value={l.name}
              maxLength={80}
              className="max-sm:col-span-1"
              onChange={(e) => {
                const known = products.find((p) => p.name === e.target.value);
                put(i, { name: e.target.value, ...(known && { cents: known.cents }) });
              }}
            />
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${l.name || "this line"}`} className="sm:order-last" onClick={() => onChange({ discountBp, lines: lines.filter((_, n) => n !== i) })}>
              <Trash2 />
            </Button>
            <Input aria-label="How many" type="number" min={1} max={10_000} inputMode="numeric" value={l.qty || ""} onChange={(e) => put(i, { qty: Math.max(0, Math.trunc(Number(e.target.value))) })} />
            <MoneyInput aria-label="Price of one" value={l.cents} onChange={(cents) => put(i, { cents })} />
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" size="sm" className="justify-self-start" disabled={lines.length >= 20} onClick={() => onChange({ discountBp, lines: [...lines, { name: "", qty: 1, cents: 0 }] })}>
        <Plus />
        Add a line
      </Button>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4 border-t pt-4">
        <div>
          <ScrubField label="Discount" suffix="%" size="lg" min={0} max={manager ? 30 : 10} step={1} value={discountBp / 100} onChange={(v) => onChange({ lines, discountBp: Math.round(v * 100) })} accent={ink.main} chipColor={ink.well} />
          <p className="mt-1.5 text-[0.8125rem] text-soft">Drag it, or type. You can give up to {manager ? 30 : 10}%.</p>
        </div>
        <p className="text-right" aria-live="polite">
          {off > 0 && (
            <span className="block text-sm text-soft">
              {usd(full)} less {usd(off)}
            </span>
          )}
          <b className="text-2xl tracking-[-0.02em]">{usd(total)}</b>
        </p>
      </div>
    </div>
  );
}

export function LinesTable({ lines, discountBp }: { lines: Line[]; discountBp: number }) {
  const { off, total } = net(lines, discountBp);
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-[0.8125rem] text-soft">
        <tr>
          <th className="pb-1.5 font-normal">What</th>
          <th className="pb-1.5 text-right font-normal">Number</th>
          <th className="pb-1.5 text-right font-normal max-sm:hidden">Price of one</th>
          <th className="pb-1.5 text-right font-normal">Together</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l, i) => (
          <tr key={i} className="border-t">
            <td className="py-2 pr-3">{l.name}</td>
            <td className="py-2 text-right">{l.qty}</td>
            <td className="py-2 text-right max-sm:hidden">{usd(l.cents)}</td>
            <td className="py-2 pl-3 text-right">{usd(l.qty * l.cents)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        {off > 0 && (
          <tr className="border-t text-soft">
            <td className="py-2">Discount, {discountBp / 100}%</td>
            <td colSpan={2} className="max-sm:hidden" />
            <td className="sm:hidden" />
            <td className="py-2 text-right">-{usd(off)}</td>
          </tr>
        )}
        <tr className="border-t border-ink/70 font-semibold">
          <td className="py-2">Total</td>
          <td colSpan={2} className="max-sm:hidden" />
          <td className="sm:hidden" />
          <td className="py-2 text-right">{usd(total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
