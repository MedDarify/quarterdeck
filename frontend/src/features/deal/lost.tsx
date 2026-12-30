"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const USUAL = ["The price was too high", "They chose somebody else", "There is no budget this year", "They stopped answering"];

/** Asks why a deal is lost. Without a reason nobody learns from it. */
export function LostForm({ name, onLost, onBack }: { name: string; onLost: (why: string) => Promise<boolean>; onBack: () => void }) {
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await onLost(why)) onBack();
        setBusy(false);
      }}
    >
      <Field label={`Why did we lose ${name}?`}>{(p) => <Input {...p} autoFocus maxLength={140} required value={why} onChange={(e) => setWhy(e.target.value)} />}</Field>
      <div className="flex flex-wrap gap-2">
        {USUAL.map((u) => (
          <Button key={u} type="button" size="xs" variant="outline" aria-pressed={why === u} className="aria-pressed:border-main aria-pressed:bg-tint" onClick={() => setWhy(u)}>
            {u}
          </Button>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="destructive" disabled={busy || !why.trim()}>
          Mark as lost
        </Button>
        <Button type="button" variant="ghost" onClick={onBack}>
          Keep it open
        </Button>
      </div>
    </form>
  );
}
