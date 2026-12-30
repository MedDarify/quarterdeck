"use client";

import { ArrowRight, Mail, Phone, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Field } from "@/components/field";
import { Face, NoFace } from "@/components/face";
import { Mark } from "@/components/mark";
import { Pick } from "@/components/pick";
import { Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import { count, first, usd0 } from "@/lib/format";
import { useShip } from "@/lib/ship";
import { SEGMENTS, SOURCES } from "@/lib/words";
import { useDropLeadMutation, useLeadQuery, useLogLeadMutation } from "@/store/api";
import { Block } from "../drawer";
import { LogForm, Story } from "../story";
import { useGive } from "./give";
import { StatusMark } from "./status";

function DropForm({ id, onDone }: { id: string; onDone: () => void }) {
  const [drop, { isLoading }] = useDropLeadMutation();
  const [why, setWhy] = useState("");
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act(drop({ id, why }), "The lead is dropped.")) onDone();
      }}
    >
      <Field label="Why do you drop them?">{(p) => <Input {...p} autoFocus required maxLength={140} placeholder="No budget, wrong number, too far away..." value={why} onChange={(e) => setWhy(e.target.value)} />}</Field>
      <div className="flex gap-2">
        <Button type="submit" variant="destructive" disabled={isLoading || !why.trim()}>
          Drop the lead
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Keep it
        </Button>
      </div>
    </form>
  );
}

export function LeadSheet({ id, onClose, onDeal }: { id: string; onClose: () => void; onDeal: (deal: string) => void }) {
  const { data: page, error, refetch } = useLeadQuery(id);
  const { me, person, sellers, manager } = useShip();
  const [log] = useLogLeadMutation();
  const give = useGive();
  const [dropping, drop] = useState(false);
  if (error && !page)
    return (
      <div className="px-7 pt-10">
        <Trouble error={error} again={refetch} />
      </div>
    );
  if (!page) return <div className="px-7 pt-16"><Wait rows={6} /></div>;
  const { lead: l, mayChange } = page;
  const owner = person(l.ownerId);
  return (
    <>
      <header className="px-5 pt-6 pb-5 sm:px-7">
        <p className="flex items-center gap-2 pr-10 text-sm text-soft">
          <StatusMark status={l.status} />
          {SEGMENTS[l.segment]} in {l.city}. {SOURCES[l.source]}.
        </p>
        <div className="mt-4 flex items-center gap-4">
          <Mark name={l.company} className="size-14" />
          <h2 className="text-[1.75rem]">{l.company}</h2>
        </div>
        <p className="mt-3 max-w-prose text-[1.0625rem] leading-relaxed">{l.need}</p>
        <p className="mt-2 text-sm text-soft">
          {count(l.rooms, "room")}, worth about <b className="text-ink">{usd0(l.guess)}</b>
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {l.phone && (
            <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className={buttonVariants({ size: "sm" })}>
              <Phone />
              Call {first(l.contact)}, {l.phone}
            </a>
          )}
          <a href={`mailto:${l.email}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Mail />
            Email
          </a>
          <Link href={`/papers?paper=brief&lead=${l.id}`} onClick={onClose} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Printer />
            Call brief
          </Link>
        </div>
      </header>
      {l.dealId && (
        <div className="border-t bg-tint px-5 py-4 sm:px-7">
          <Button variant="link" onClick={() => onDeal(l.dealId!)}>
            This lead became a deal. Open it
            <ArrowRight />
          </Button>
        </div>
      )}
      <Block title="Before you call">
        <ul className="grid gap-2">
          {page.questions.map((q) => (
            <li key={q} className="flex gap-3">
              <span aria-hidden className="mt-2.5 h-[2.5px] w-3.5 shrink-0 bg-main" />
              {q}
            </li>
          ))}
        </ul>
        {!!page.like.length && (
          <div className="mt-5 rounded-lg bg-well p-4">
            <p className="text-sm font-semibold">Customers like them</p>
            <ul className="mt-1.5 text-sm">
              {page.like.map((c) => (
                <li key={c.dealId} className="flex justify-between gap-3 py-0.5">
                  <button className="text-left underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => onDeal(c.dealId)}>
                    {c.name}, {c.city}
                  </button>
                  {usd0(c.cents)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Block>
      {l.status !== "deal" && (
        <Block title="Who looks after them">
          {manager ? (
            <Pick label="Who looks after them" none="Nobody yet" className="w-full sm:w-72" value={l.ownerId ?? ""} onChange={(v) => void give([l], v || null)} options={sellers.map((s) => ({ value: s.id, label: s.name }))} />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              {owner ? <Face name={owner.name} /> : <NoFace />}
              {owner?.name ?? "Nobody yet"}
              {!owner && (
                <Button size="sm" variant="soft" onClick={() => give([l], me.id)}>
                  I take it
                </Button>
              )}
              {owner?.id === me.id && (
                <Button size="sm" variant="ghost" onClick={() => give([l], null)}>
                  Give it back
                </Button>
              )}
            </div>
          )}
        </Block>
      )}
      <Block title="What happened">
        {mayChange && <LogForm answer onSave={({ kind, text, reached }) => act(log({ id: l.id, kind, text, reached }))} />}
        <Story doings={page.doings} />
      </Block>
      {mayChange && (
        <div className="sticky bottom-0 mt-auto border-t bg-sheet/95 px-5 py-4 backdrop-blur-md sm:px-7">
          {dropping ? (
            <DropForm id={l.id} onDone={() => drop(false)} />
          ) : (
            <div className="flex flex-wrap gap-2">
              <Link href={`?new=deal&from=${l.id}`} className={buttonVariants()}>
                Make it a deal
              </Link>
              {l.status !== "dropped" && (
                <Button variant="ghost" className="text-warn-ink" onClick={() => drop(true)}>
                  Drop it
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
