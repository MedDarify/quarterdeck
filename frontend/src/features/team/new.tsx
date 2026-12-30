"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/field";
import { MoneyInput } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { first } from "@/lib/format";
import { errorOf, otherError } from "@/lib/problem";
import { useAddPersonMutation } from "@/store/api";

export function NewPersonForm({ onDone }: { onDone: () => void }) {
  const [add, { isLoading, error, data }] = useAddPersonMutation();
  const [p, setP] = useState({ name: "", email: "", title: "Sales rep", quota: 30_000_000 });
  const [copied, setCopied] = useState(false);
  if (data)
    return (
      <div className="grid gap-4 px-5 pt-6 pb-8 sm:px-7">
        <h2 className="pr-10 text-[1.75rem]">{first(p.name)} can sign in</h2>
        <p className="text-soft">Give them these words yourself. The password is shown only now, and nobody can look it up later.</p>
        <dl className="grid gap-3 rounded-2xl bg-hero p-5 text-on-hero">
          <div>
            <dt className="text-sm text-hero-soft">Email</dt>
            <dd className="text-lg font-medium break-all">{data.email}</dd>
          </div>
          <div>
            <dt className="text-sm text-hero-soft">First password</dt>
            <dd className="text-lg font-medium break-all">{data.password}</dd>
          </div>
        </dl>
        <div className="flex gap-2">
          <Button
            variant="soft"
            onClick={async () => {
              await navigator.clipboard.writeText(data.password).catch(() => null);
              setCopied(true);
            }}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy the password"}
          </Button>
          <Button onClick={onDone}>Done</Button>
        </div>
      </div>
    );
  const text = (key: "name" | "email" | "title", label: string, more?: React.ComponentProps<"input">) => (
    <Field label={label} error={errorOf(error, key)}>
      {(f) => <Input {...f} required maxLength={80} value={p[key]} onChange={(e) => setP({ ...p, [key]: e.target.value })} {...more} />}
    </Field>
  );
  return (
    <form
      className="grid gap-4 px-5 pt-6 pb-8 sm:px-7"
      onSubmit={(e) => {
        e.preventDefault();
        void add(p);
      }}
    >
      <div>
        <h2 className="pr-10 text-[1.75rem]">A new person</h2>
        <p className="mt-1 text-soft">They sell from today on, and see only what a rep may change.</p>
      </div>
      {text("name", "Name", { autoFocus: true })}
      {text("email", "Email", { type: "email" })}
      {text("title", "What they do")}
      <Field label="Quota for a quarter" error={errorOf(error, "quota")}>
        {(f) => <MoneyInput {...f} value={p.quota} onChange={(quota) => setP({ ...p, quota })} />}
      </Field>
      {otherError(error, ["name", "email", "title", "quota"]) && (
        <p role="alert" className="text-sm text-warn-ink">
          {otherError(error, ["name", "email", "title", "quota"])}
        </p>
      )}
      <Button type="submit" className="justify-self-start" disabled={isLoading}>
        {isLoading ? "Adding..." : "Add them"}
      </Button>
    </form>
  );
}
