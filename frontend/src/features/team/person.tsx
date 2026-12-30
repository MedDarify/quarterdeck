"use client";

import { FileText, Mail, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import ActivityRibbon from "@/components/bits/ActivityRibbon";
import { Face } from "@/components/face";
import { Field } from "@/components/field";
import { MoneyInput } from "@/components/money";
import { Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Block } from "@/features/drawer";
import { act } from "@/lib/act";
import { addDays, count, dayNumber, long, percent, share, short, usd, usd0, usdShort } from "@/lib/format";
import { useInk, useMedia } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Person, Standing, Term } from "@/lib/types";
import { SEGMENTS } from "@/lib/words";
import { useAgreeMutation, useStatementQuery } from "@/store/api";

function QuotaForm({ id, quarter, quota, onDone }: { id: string; quarter: Term; quota: number; onDone: () => void }) {
  const [agree, { isLoading }] = useAgreeMutation();
  const [cents, setCents] = useState(quota);
  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-2.5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act(agree({ id, quarter: quarter.starts, cents }), "The quota is changed.")) onDone();
      }}
    >
      <Field label={`Quota for ${quarter.label}`} className="w-52">
        {(p) => <MoneyInput {...p} autoFocus value={cents} onChange={setCents} />}
      </Field>
      <Button type="submit" disabled={isLoading || cents === quota}>
        Save
      </Button>
      <Button type="button" variant="ghost" onClick={onDone}>
        Keep it
      </Button>
    </form>
  );
}

/** Every won deal and what it brings to the person who won it. */
function Commission({ id, quarter }: { id: string; quarter: Term }) {
  const { set } = useAddress();
  const { data: s, error, refetch } = useStatementQuery({ id, quarter: quarter.starts });
  if (!s) return error ? <Trouble error={error} again={refetch} /> : <Wait rows={4} />;
  const rate = (bp: number) => `${bp / 100}%`;
  return (
    <>
      <p className="text-soft">
        {rate(s.rateBp)} of what is sold, and {rate(s.extraBp)} of what is above the quota.
      </p>
      {s.deals.length ? (
        <table className="mt-3 w-full text-sm">
          <thead className="text-left text-[0.8125rem] text-soft">
            <tr>
              <th className="pb-1.5 font-normal">Deal</th>
              <th className="pb-1.5 font-normal max-sm:hidden">Won on</th>
              <th className="pb-1.5 text-right font-normal">Worth</th>
              <th className="pb-1.5 text-right font-normal">Commission</th>
            </tr>
          </thead>
          <tbody>
            {s.deals.map((d) => (
              <tr key={d.dealId} className="border-t">
                <td className="py-2 pr-3">
                  <button className="rounded-sm text-left underline decoration-line underline-offset-4 outline-none hover:decoration-ink focus-visible:ring-3 focus-visible:ring-ring/50" onClick={() => set({ deal: d.dealId }, "push")}>
                    {d.name}
                  </button>
                  {d.above && <span className="ml-2 text-[0.8125rem] text-tint-ink">above the quota</span>}
                </td>
                <td className="py-2 text-soft max-sm:hidden">{short(d.on)}</td>
                <td className="py-2 text-right">{usd(d.cents)}</td>
                <td className="py-2 pl-3 text-right">{usd(d.commission)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-ink/70 font-semibold">
              <td className="py-2">Total</td>
              <td className="max-sm:hidden" />
              <td className="py-2 text-right">{usd(s.booked)}</td>
              <td className="py-2 text-right">{usd(s.commission)}</td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <p className="mt-2">No deal is won in {quarter.label} yet.</p>
      )}
    </>
  );
}

export function PersonSheet({ person: p, standing: s, quarter, now }: { person: Person; standing: Standing; quarter: Term; now: boolean }) {
  const { me, manager, today } = useShip();
  const ink = useInk();
  const small = useMedia("(max-width: 40rem)");
  const [changing, change] = useState(false);
  const segments = s.segments.filter((g) => g.won + g.lost > 0 || g.booked > 0).sort((a, b) => b.booked - a.booked);
  const most = Math.max(1, ...segments.map((g) => g.booked));
  // The weeks to come have no figures yet.
  const weeks = now ? s.weeks.slice(0, Math.max(2, Math.floor((dayNumber(today) - dayNumber(quarter.starts)) / 7) + 1)) : s.weeks;
  const maySee = manager || me.id === p.id;
  return (
    <>
      <header className="px-5 pt-6 pb-5 sm:px-7">
        <div className="flex items-center gap-4 pr-10">
          <Face name={p.name} className="size-20" />
          <div className="min-w-0">
            <h2 className="text-[1.75rem]">{p.name}</h2>
            <p className="text-soft">
              {p.title}, here since {long(p.joinedOn)}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-4 rounded-2xl bg-hero px-5 py-4 text-on-hero">
          {[
            ["Booked", usd0(s.booked), `${percent(s.reachedBp)} of the quota`],
            [now ? "On course for" : "Quota", usd0(now ? s.forecast : s.quota), now ? `of ${usd0(s.quota)}` : quarter.label],
            ["Won", `${s.won} of ${s.won + s.lost}`, s.won + s.lost ? `${percent(share(s.won, s.won + s.lost))} say yes` : "None decided"],
          ].map(([name, value, note]) => (
            <div key={name} className="min-w-0">
              <dt className="text-[0.8125rem] text-hero-soft">{name}</dt>
              <dd className="text-[clamp(1.0625rem,3.4vw,1.375rem)] font-semibold tracking-[-0.035em]">{value}</dd>
              <dd className="text-[0.8125rem] text-hero-soft">{note}</dd>
            </div>
          ))}
        </dl>
        {changing ? (
          <QuotaForm id={p.id} quarter={quarter} quota={s.quota} onDone={() => change(false)} />
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`mailto:${p.email}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              <Mail />
              Write an email
            </a>
            {manager && now && (
              <Button variant="secondary" size="sm" onClick={() => change(true)}>
                <Pencil />
                Change the quota
              </Button>
            )}
            {maySee && (
              <Link href={`/papers?paper=commission&who=${p.id}${now ? "" : `&quarter=${quarter.starts}`}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                <FileText />
                Commission statement
              </Link>
            )}
          </div>
        )}
      </header>
      <Block title="Week by week">
        <ActivityRibbon
          key={String(small)}
          data={weeks.map((cents, i) => ({ label: `Week from ${short(addDays(quarter.starts, i * 7))}`, value: Math.round(cents / 100) }))}
          defaultIndex={weeks.indexOf(Math.max(...weeks))}
          label="Booked"
          unit=""
          showDelta={false}
          formatValue={(v) => usdShort(v * 100)}
          color={ink.main}
          width={small ? 330 : 584}
          height={190}
        />
      </Block>
      {!!segments.length && (
        <Block title="Who buys from them">
          <ul className="grid gap-3">
            {segments.map((g) => (
              <li key={g.segment} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
                <span className="font-medium">{SEGMENTS[g.segment]}</span>
                <span aria-hidden className="h-2.5 rounded-full bg-main" style={{ width: `max(0.625rem, ${(g.booked / most) * 100}%)` }} />
                <span className="text-right text-sm text-soft">
                  <b className="text-[0.9375rem] text-ink">{usdShort(g.booked)}</b>, {count(g.won, "deal")}
                </span>
              </li>
            ))}
          </ul>
        </Block>
      )}
      {maySee && (
        <Block title="Commission">
          <Commission id={p.id} quarter={quarter} />
        </Block>
      )}
    </>
  );
}
