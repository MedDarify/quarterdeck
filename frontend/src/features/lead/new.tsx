"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { MoneyInput } from "@/components/money";
import { Pick } from "@/components/pick";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorOf, otherError } from "@/lib/problem";
import { useShip } from "@/lib/ship";
import type { NewLead } from "@/lib/types";
import { keys, SEGMENTS, SOURCES } from "@/lib/words";
import { useAddLeadMutation } from "@/store/api";

const FIELDS = ["company", "contact", "contactRole", "email", "phone", "city", "need", "rooms", "guess"];

export function NewLeadForm({ onDone }: { onDone: (id: string) => void }) {
  const { manager } = useShip();
  const [add, { isLoading, error }] = useAddLeadMutation();
  const [l, setL] = useState<NewLead>({ company: "", contact: "", contactRole: "", email: "", phone: "", city: "", segment: "offices", source: "website", need: "", rooms: 1, guess: 0 });
  const put = (change: Partial<NewLead>) => setL((l) => ({ ...l, ...change }));
  const text = (key: "company" | "contact" | "contactRole" | "email" | "phone" | "city", label: string, more?: React.ComponentProps<"input">) => (
    <Field label={label} error={errorOf(error, key)}>
      {(p) => <Input {...p} maxLength={80} value={l[key]} onChange={(e) => put({ [key]: e.target.value })} {...more} />}
    </Field>
  );
  return (
    <form
      className="px-5 pt-6 pb-8 sm:px-7"
      onSubmit={async (e) => {
        e.preventDefault();
        const made = await add(l).unwrap().catch(() => null);
        if (made) onDone(made.lead.id);
      }}
    >
      <h2 className="pr-10 text-[1.75rem]">A new lead</h2>
      <p className="mt-1 mb-6 text-soft">{manager ? "It waits on the list until you give it to somebody." : "You look after the leads you add."}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("company", "Company", { required: true, autoFocus: true })}
        {text("city", "Town", { required: true })}
        {text("contact", "Who asked", { required: true })}
        {text("contactRole", "What they do there")}
        {text("email", "Email", { type: "email", required: true })}
        {text("phone", "Phone", { type: "tel", maxLength: 40 })}
        <Field label="Kind of place">{(p) => <Pick id={p.id} className="w-full" value={l.segment} onChange={(v) => v && put({ segment: v })} options={keys(SEGMENTS).map((k) => ({ value: k, label: SEGMENTS[k] }))} />}</Field>
        <Field label="How did they find us?">{(p) => <Pick id={p.id} className="w-full" value={l.source} onChange={(v) => v && put({ source: v })} options={keys(SOURCES).map((k) => ({ value: k, label: SOURCES[k] }))} />}</Field>
        <Field label="What do they need?" error={errorOf(error, "need")} className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={3} required maxLength={400} value={l.need} onChange={(e) => put({ need: e.target.value })} />}
        </Field>
        <Field label="How many rooms" error={errorOf(error, "rooms")}>
          {(p) => <Input {...p} type="number" min={1} max={1000} required value={l.rooms || ""} onChange={(e) => put({ rooms: Math.trunc(Number(e.target.value)) })} />}
        </Field>
        <Field label="What could it be worth?" error={errorOf(error, "guess")}>
          {(p) => <MoneyInput {...p} value={l.guess} onChange={(guess) => put({ guess })} />}
        </Field>
      </div>
      {otherError(error, FIELDS) && (
        <p role="alert" className="mt-4 text-sm text-warn-ink">
          {otherError(error, FIELDS)}
        </p>
      )}
      <Button type="submit" className="mt-6" disabled={isLoading}>
        {isLoading ? "Adding..." : "Add the lead"}
      </Button>
    </form>
  );
}
