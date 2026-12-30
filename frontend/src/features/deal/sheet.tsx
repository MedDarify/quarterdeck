"use client";

import { ArrowUpRight, FileText, Mail, Pencil, RotateCcw, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import BellToggle from "@/components/bits/BellToggle";
import ClickSpark from "@/components/bits/ClickSpark";
import HoldButton from "@/components/bits/HoldButton";
import RubberSegment from "@/components/bits/RubberSegment";
import SpringCheck from "@/components/bits/SpringCheck";
import { Field } from "@/components/field";
import { Face } from "@/components/face";
import { Mark } from "@/components/mark";
import { Pick } from "@/components/pick";
import { Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import { count, first, long, near, usd, usd0 } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useShip } from "@/lib/ship";
import type { DealPage } from "@/lib/types";
import { isOpen, OPEN, SEGMENTS, SOURCES, STAGES } from "@/lib/words";
import { useChangeDealMutation, useDealQuery, useLogDealMutation, useMoveDealMutation, useWatchDealMutation } from "@/store/api";
import { Block } from "../drawer";
import { LogForm, Story } from "../story";
import { LinesEditor, LinesTable } from "./lines";
import { LostForm } from "./lost";

function Stages({ page }: { page: DealPage }) {
  const { deal: d, mayChange } = page;
  const { stages } = useShip();
  const ink = useInk();
  const [move, { isLoading }] = useMoveDealMutation();
  const [losing, lose] = useState(false);
  const chance = stages.find((s) => s.stage === d.stage)?.chance;
  return (
    <div className="grid gap-4 border-t px-5 py-5 sm:px-7">
      <div className="grid gap-2">
        <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
          <RubberSegment
            aria-label="Stage of the deal"
            items={OPEN.map((s) => ({ value: s, label: STAGES[s] }))}
            value={d.stage}
            onChange={(to) => to !== d.stage && void act(move({ id: d.id, from: d.stage, to: to as typeof d.stage }))}
            disabled={!mayChange || isLoading}
            trackColor={ink.well}
            textColor={ink.ink}
            thumbColor={ink.ink}
            activeTextColor={ink.sheet}
            radius={22}
          />
        </div>
        <p className="text-sm text-soft">
          Of a hundred deals at this stage, {chance} are won. The forecast counts on <b className="text-ink">{usd0(d.weighted)}</b>.
        </p>
      </div>
      {mayChange &&
        (losing ? (
          <LostForm name={d.name} onBack={() => lose(false)} onLost={(why) => act(move({ id: d.id, from: d.stage, to: "lost", why }), `${d.name} is marked as lost.`)} />
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <ClickSpark sparkColor={[ink.main, ink.warn, "#ffc72c"]} sparkCount={14} sparkRadius={46} sparkSize={13} className="w-auto!">
              <HoldButton
                backgroundColor={ink.main}
                textColor={ink.onMain}
                fillColor={ink.deep}
                fillTextColor="#ffffff"
                holdTime={1100}
                radius={22}
                icon={<Trophy size={17} />}
                doneIcon={<Trophy size={17} />}
                doneLabel="Won"
                onHold={() => void act(move({ id: d.id, from: d.stage, to: "won" }), `${d.name} is won. ${usd(d.cents)} is booked.`)}
              >
                Hold to win
              </HoldButton>
            </ClickSpark>
            <Button variant="destructive" onClick={() => lose(true)}>
              It is lost
            </Button>
          </div>
        ))}
    </div>
  );
}

function Closed({ page }: { page: DealPage }) {
  const { deal: d } = page;
  const { manager } = useShip();
  const [move, { isLoading }] = useMoveDealMutation();
  const won = d.stage === "won";
  return (
    <div className={won ? "border-t bg-tint px-5 py-4 sm:px-7" : "border-t bg-warn-soft px-5 py-4 sm:px-7"}>
      <p className={won ? "font-semibold text-tint-ink" : "font-semibold text-warn-ink"}>
        {STAGES[d.stage]} on {long(d.closedOn!)}
      </p>
      {d.lostWhy && <p className="mt-0.5">{d.lostWhy}</p>}
      {manager && (
        <Button variant="link" className="mt-1.5" disabled={isLoading} onClick={() => act(move({ id: d.id, from: d.stage, to: "terms" }), `${d.name} is open again.`)}>
          <RotateCcw />
          Open it again
        </Button>
      )}
    </div>
  );
}

function Next({ page }: { page: DealPage }) {
  const { deal: d, mayChange } = page;
  const { today } = useShip();
  const ink = useInk();
  const [change, { isLoading }] = useChangeDealMutation();
  const [done, setDone] = useState(false);
  const [text, setText] = useState("");
  const [on, setOn] = useState("");
  if (d.nextStep)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SpringCheck
          label={d.nextStep}
          checked={done}
          disabled={!mayChange || isLoading}
          color={ink.ink}
          fillColor={ink.main}
          checkColor={ink.onMain}
          boxSize={22}
          boxRadius={8}
          fontSize={16}
          onChange={async (on) => {
            setDone(on);
            if (!on) return;
            await new Promise((r) => setTimeout(r, 650)); // so the line through the words is seen
            await act(change({ id: d.id, next: { text: "", on: null } }), "Done. What comes next?");
            setDone(false);
          }}
        />
        {d.nextOn && <span className={d.nextOn < today ? "text-sm font-medium text-warn-ink" : "text-sm text-soft"}>{near(d.nextOn, today)}</span>}
      </div>
    );
  if (!mayChange) return <p className="text-soft">Nothing is planned.</p>;
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_auto_auto]"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act(change({ id: d.id, next: { text, on: on || null } }))) setText("");
      }}
    >
      <Input aria-label="What comes next" placeholder="Send the drawings, call about the date..." maxLength={140} required value={text} onChange={(e) => setText(e.target.value)} />
      <Input aria-label="On which day" type="date" min={today} className="sm:w-40" value={on} onChange={(e) => setOn(e.target.value)} />
      <Button type="submit" variant="soft" disabled={isLoading || !text.trim()}>
        Plan it
      </Button>
    </form>
  );
}

function Lines({ page }: { page: DealPage }) {
  const { deal: d, mayChange } = page;
  const [change, { isLoading }] = useChangeDealMutation();
  const [draft, setDraft] = useState<{ lines: DealPage["lines"]; discountBp: number } | null>(null);
  return (
    <Block
      title="What they buy"
      right={
        mayChange &&
        isOpen(d.stage) &&
        !draft && (
          <Button variant="ghost" size="sm" onClick={() => setDraft({ lines: page.lines, discountBp: d.discountBp })}>
            <Pencil />
            Change
          </Button>
        )
      }
    >
      {draft ? (
        <form
          className="grid gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act(change({ id: d.id, ...draft }), "The deal is changed.")) setDraft(null);
          }}
        >
          <LinesEditor {...draft} onChange={setDraft} />
          <div className="flex gap-2">
            <Button type="submit" disabled={isLoading}>
              Save the lines
            </Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
              Keep it as it was
            </Button>
          </div>
        </form>
      ) : (
        <LinesTable lines={page.lines} discountBp={d.discountBp} />
      )}
    </Block>
  );
}

function Details({ page }: { page: DealPage }) {
  const { deal: d, mayChange } = page;
  const { person, sellers, manager, today } = useShip();
  const [change] = useChangeDealMutation();
  const open = isOpen(d.stage);
  return (
    <Block title="Who and when">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Should close on" error={d.late ? "This day is over. Pick a new one." : undefined}>
          {(p) =>
            open && mayChange ? (
              <Input {...p} type="date" min={today} key={d.closesOn} defaultValue={d.closesOn} onBlur={(e) => e.target.value && e.target.value !== d.closesOn && void act(change({ id: d.id, closesOn: e.target.value }), "The closing date is moved.")} />
            ) : (
              <p id={p.id}>{long(d.closesOn)}</p>
            )
          }
        </Field>
        <Field label="Looked after by">
          {(p) =>
            open && manager ? (
              <Pick id={p.id} className="w-full" value={d.ownerId} onChange={(v) => v && v !== d.ownerId && void act(change({ id: d.id, ownerId: v }), `${d.name} is with ${first(person(v)?.name ?? "")} now.`)} options={sellers.map((s) => ({ value: s.id, label: s.name }))} />
            ) : (
              <p id={p.id}>{person(d.ownerId)?.name}</p>
            )
          }
        </Field>
      </div>
      <dl className="mt-5 grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
        <dt className="text-soft">Contact</dt>
        <dd>
          {d.contact}
          {d.contactRole && <span className="text-soft">, {d.contactRole}</span>}
        </dd>
        <dt className="text-soft">Email</dt>
        <dd>
          <a href={`mailto:${d.email}`} className="break-all text-tint-ink underline decoration-main/35 underline-offset-4 hover:decoration-main">
            {d.email}
          </a>
        </dd>
        <dt className="text-soft">How they came</dt>
        <dd>{SOURCES[d.source]}</dd>
        <dt className="text-soft">Open since</dt>
        <dd>{long(d.madeOn)}</dd>
      </dl>
    </Block>
  );
}

export function DealSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: page, error, refetch } = useDealQuery(id);
  const { person } = useShip();
  const ink = useInk();
  const [watch] = useWatchDealMutation();
  const [log] = useLogDealMutation();
  if (error && !page)
    return (
      <div className="px-7 pt-10">
        <Trouble error={error} again={refetch} />
      </div>
    );
  if (!page) return <div className="px-7 pt-16"><Wait rows={6} /></div>;
  const d = page.deal;
  const owner = person(d.ownerId);
  return (
    <>
      <header className="px-5 pt-6 pb-5 sm:px-7">
        <div className="flex items-center gap-2 pr-10 text-sm text-soft">
          Deal {d.number}, {SEGMENTS[d.segment].toLowerCase()} in {d.city}
          {owner && (
            <>
              <Face name={owner.name} className="ml-1 size-6" />
              {owner.name}
            </>
          )}
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Mark name={d.name} className="size-14" />
          <div className="min-w-0">
            <h2 className="text-[1.375rem]">{d.name}</h2>
            <p className="mt-0.5 text-[2rem] leading-none font-semibold tracking-[-0.045em]">{usd(d.cents)}</p>
          </div>
        </div>
        {isOpen(d.stage) && d.quiet > 0 && <p className={d.quiet >= 14 ? "mt-3 text-sm text-warn-ink" : "mt-3 text-sm text-soft"}>{count(d.quiet, "day")} since the last word</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <BellToggle
            offLabel="Tell me when it moves"
            onLabel="You will hear about it"
            pressed={d.watching}
            onChange={(on) => void act(watch({ id: d.id, on }))}
            size="sm"
            radius={22}
            color={ink.ink}
            background={ink.well}
            onColor={ink.sheet}
            onBackground={ink.ink}
            badge={false}
          />
          <Link href={`/papers?paper=proposal&deal=${d.id}`} onClick={onClose} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <FileText />
            Proposal
          </Link>
          <a href={`mailto:${d.email}?subject=${encodeURIComponent(`${d.name}: your quiet rooms`)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Mail />
            Write to {first(d.contact)}
            <ArrowUpRight className="text-soft" />
          </a>
        </div>
      </header>
      {isOpen(d.stage) ? <Stages page={page} /> : <Closed page={page} />}
      {isOpen(d.stage) && (
        <Block title="What comes next">
          <Next page={page} />
        </Block>
      )}
      <Lines page={page} />
      <Details page={page} />
      <Block title="What happened">
        {page.mayChange && <LogForm onSave={({ kind, text }) => act(log({ id: d.id, kind, text }))} />}
        <Story doings={page.doings} />
      </Block>
    </>
  );
}
