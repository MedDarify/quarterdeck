"use client";

import { cn } from "cn";
import { CalendarDays, Mail, MoveRight, NotebookPen, Phone, ThumbsDown, Trophy } from "lucide-react";
import { useState } from "react";
import RubberSegment from "@/components/bits/RubberSegment";
import { Face } from "@/components/face";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { near } from "@/lib/format";
import { useInk } from "@/lib/hooks";
import { useShip } from "@/lib/ship";
import type { Doing, DoingKind } from "@/lib/types";
import { DOINGS } from "@/lib/words";

const ICONS: Record<DoingKind, typeof Phone> = { call: Phone, meeting: CalendarDays, email: Mail, note: NotebookPen, move: MoveRight, won: Trophy, lost: ThumbsDown };
const KINDS: DoingKind[] = ["call", "meeting", "email", "note"];
const ASK: Partial<Record<DoingKind, string>> = { call: "What did you talk about?", meeting: "What came out of it?", email: "What did you write?", note: "What should the others know?" };
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Writes down what happened. With `answer`, also if somebody picked up. */
export function LogForm({ answer, onSave }: { answer?: boolean; onSave: (what: { kind: DoingKind; text: string; reached: boolean }) => Promise<boolean> }) {
  const ink = useInk();
  const [kind, setKind] = useState<DoingKind>("call");
  const [text, setText] = useState("");
  const [reached, setReached] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await onSave({ kind, text, reached })) setText("");
        setBusy(false);
      }}
    >
      <RubberSegment
        aria-label="What did you do"
        items={KINDS.map((k) => ({ value: k, label: DOINGS[k] }))}
        value={kind}
        onChange={(k) => setKind(k as DoingKind)}
        trackColor={ink.well}
        textColor={ink.ink}
        thumbColor={ink.ink}
        activeTextColor={ink.sheet}
        radius={22}
        className="justify-self-start"
      />
      <Textarea aria-label={ASK[kind]} placeholder={ASK[kind]} rows={3} maxLength={500} required value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {answer && kind !== "note" ? (
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox checked={reached} onCheckedChange={(c) => setReached(c === true)} />
            They answered
          </label>
        ) : (
          <span />
        )}
        <Button type="submit" variant="soft" disabled={busy || !text.trim()}>
          Write it down
        </Button>
      </div>
    </form>
  );
}

/** What happened, the newest first. */
export function Story({ doings }: { doings: Doing[] }) {
  const { person, today } = useShip();
  if (!doings.length) return <p className="mt-5 text-sm text-soft">Nothing is written down yet.</p>;
  return (
    <ol className="mt-6 grid">
      {doings.map((d, i) => {
        const Icon = ICONS[d.kind];
        const who = person(d.personId);
        return (
          <li key={d.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < doings.length - 1 && <span aria-hidden className="absolute top-8 bottom-0 left-[0.9375rem] w-px bg-line" />}
            <span
              className={cn("grid size-[1.875rem] shrink-0 place-items-center rounded-full", d.kind === "won" ? "bg-tint text-tint-ink" : d.kind === "lost" ? "bg-warn-soft text-warn-ink" : "bg-well text-soft")}
            >
              <Icon className="size-4" aria-label={DOINGS[d.kind]} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words">{d.text}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem] text-soft">
                {who && <Face name={who.name} className="size-4" />}
                {who?.name}, {near(d.at.slice(0, 10), today)} at {clock.format(new Date(d.at))}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
