"use client";

import { useState } from "react";
import Stepper, { Step } from "@/components/bits/Stepper";
import { Field } from "@/components/field";
import { Pick } from "@/components/pick";
import { Trouble, Wait } from "@/components/state";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import { addDays, long, usd } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { errorOf, otherError } from "@/lib/problem";
import { useShip } from "@/lib/ship";
import { net } from "@/lib/sum";
import type { Lead, NewDeal } from "@/lib/types";
import { keys, SEGMENTS, SOURCES } from "@/lib/words";
import { useAddDealMutation, useLeadQuery } from "@/store/api";
import { LinesEditor } from "./lines";

/** The fields of each step, to go back to the one the server does not like. */
const STEPS = [["name", "contact", "contactRole", "email", "city"], ["lines", "discountBp"], ["closesOn", "ownerId"]];

function Form({ lead, onDone }: { lead?: Lead; onDone: (id: string) => void }) {
  const { me, sellers, manager, today, person } = useShip();
  const ink = useInk();
  const [step, setStep] = useState(1);
  const [add, { isLoading, error }] = useAddDealMutation();
  const [d, setD] = useState<NewDeal>({
    leadId: lead?.id ?? null,
    name: lead?.company ?? "",
    contact: lead?.contact ?? "",
    contactRole: lead?.contactRole ?? "",
    email: lead?.email ?? "",
    city: lead?.city ?? "",
    segment: lead?.segment ?? "offices",
    source: lead?.source ?? "website",
    ownerId: lead?.ownerId ?? (manager ? sellers[0]?.id : me.id),
    closesOn: addDays(today, 30),
    discountBp: 0,
    lines: [{ name: "Room survey", qty: 1, cents: 65_000 }],
  });
  const put = (change: Partial<NewDeal>) => setD((d) => ({ ...d, ...change }));
  const ready = [d.name.trim() && d.contact.trim() && d.email.includes("@") && d.city.trim(), d.lines.length && d.lines.every((l) => l.name.trim() && l.qty > 0), d.closesOn >= today && d.ownerId];
  const text = (key: "name" | "contact" | "contactRole" | "email" | "city", label: string, more?: React.ComponentProps<"input">) => (
    <Field label={label} error={errorOf(error, key)}>
      {(p) => <Input {...p} maxLength={80} value={d[key]} onChange={(e) => put({ [key]: e.target.value })} {...more} />}
    </Field>
  );

  async function save() {
    const made = await add(d)
      .unwrap()
      .catch((e: { field?: string }) => {
        const at = STEPS.findIndex((f) => e.field && f.includes(e.field));
        if (at >= 0) setStep(at + 1);
      });
    if (!made) return;
    await act({ unwrap: async () => made }, `${made.deal.name} is in the pipeline.`);
    onDone(made.deal.id);
  }

  return (
    <div className="px-5 pt-6 pb-8 sm:px-7">
      <h2 className="pr-10 text-[1.75rem]">{lead ? `${lead.company} becomes a deal` : "A new deal"}</h2>
      <p className="mt-1 mb-6 text-soft">It starts at the first talk.{lead && " What was said with them so far comes along."}</p>
      <Stepper
        step={step}
        onStepChange={setStep}
        onFinalStepCompleted={() => void save()}
        linear
        theme={ink.dark ? "dark" : "light"}
        accentColor={ink.main}
        frame={false}
        radius={22}
        width="100%"
        nextButtonProps={{ disabled: !ready[step - 1] || isLoading, className: "h-11! rounded-full! px-5!" }}
        backButtonProps={{ className: "h-11! rounded-full! px-5! bg-none!" }}
        style={LOOK}
        completeButtonText="Open the deal"
      >
        <Step title="Who">
          <div className="grid gap-4 py-1 sm:grid-cols-2">
            {text("name", "Customer", { autoFocus: true })}
            {text("city", "Town")}
            {text("contact", "Who you talk to")}
            {text("contactRole", "What they do there")}
            {text("email", "Email", { type: "email" })}
            <Field label="Kind of place">{(p) => <Pick id={p.id} className="w-full" value={d.segment} onChange={(v) => v && put({ segment: v })} options={keys(SEGMENTS).map((k) => ({ value: k, label: SEGMENTS[k] }))} />}</Field>
            <Field label="How did they find us?">{(p) => <Pick id={p.id} className="w-full" value={d.source} onChange={(v) => v && put({ source: v })} options={keys(SOURCES).map((k) => ({ value: k, label: SOURCES[k] }))} />}</Field>
          </div>
        </Step>
        <Step title="What">
          <div className="py-1">
            <LinesEditor lines={d.lines} discountBp={d.discountBp} onChange={put} />
            {errorOf(error, "lines", "discountBp") && (
              <p role="alert" className="mt-3 text-sm text-warn-ink">
                {errorOf(error, "lines", "discountBp")}
              </p>
            )}
          </div>
        </Step>
        <Step title="When">
          <div className="grid gap-4 py-1 sm:grid-cols-2">
            <Field label="Should close on" error={errorOf(error, "closesOn")}>
              {(p) => <Input {...p} type="date" min={today} value={d.closesOn} onChange={(e) => put({ closesOn: e.target.value })} />}
            </Field>
            <Field label="Looked after by" error={errorOf(error, "ownerId")}>
              {(p) => (manager ? <Pick {...p} className="w-full" value={d.ownerId} onChange={(v) => v && put({ ownerId: v })} options={sellers.map((s) => ({ value: s.id, label: s.name }))} /> : <p id={p.id} className="py-2">{me.name}</p>)}
            </Field>
            <p className="rounded-xl bg-well p-4 sm:col-span-2">
              <b>{d.name}</b> in {d.city}, for <b>{usd(net(d.lines, d.discountBp).total)}</b>. {person(d.ownerId)?.name} looks after it, and it should close on {d.closesOn ? long(d.closesOn) : "a day you pick"}.
            </p>
            {otherError(error, STEPS.flat()) && (
              <p role="alert" className="text-sm text-warn-ink sm:col-span-2">
                {otherError(error, STEPS.flat())}
              </p>
            )}
          </div>
        </Step>
      </Stepper>
    </div>
  );
}

function FromLead({ id, onDone }: { id: string; onDone: (id: string) => void }) {
  const { data, error, refetch } = useLeadQuery(id);
  if (data) return <Form lead={data.lead} onDone={onDone} />;
  return <div className="px-7 pt-16">{error ? <Trouble error={error} again={refetch} /> : <Wait rows={5} />}</div>;
}

/** The steps in the colours of the app. */
const LOOK = {
  "--stepper-well": "var(--well)",
  "--stepper-tile": "var(--lit)",
  "--stepper-tile-edge": "transparent",
  "--stepper-tile-highlight": "transparent",
  "--stepper-tile-shadow": "0 1px 3px rgb(0 0 0 / 0.12)",
  "--stepper-ink": "var(--ink)",
  "--stepper-muted": "var(--soft)",
  "--stepper-well-radius": "999px",
  "--stepper-tile-radius": "999px",
} as React.CSSProperties;

export function NewDealForm({ from, onDone }: { from?: string; onDone: (id: string) => void }) {
  return from ? <FromLead id={from} onDone={onDone} /> : <Form onDone={onDone} />;
}
