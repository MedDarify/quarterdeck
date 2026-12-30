"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Topography from "@/components/bits/Topography";
import { DayNight } from "@/components/day-night";
import { Face } from "@/components/face";
import { Field } from "@/components/field";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { openNew } from "@/lib/act";
import { useInk, useReady } from "@/lib/hooks";
import { errorOf, otherError } from "@/lib/problem";
import { useEnterMutation, useSamplesQuery } from "@/store/api";

export function SignIn() {
  const next = useSearchParams().get("next");
  const { dark } = useInk();
  const ready = useReady();
  const { data: samples = [] } = useSamplesQuery();
  const [enter, { isLoading, error }] = useEnterMutation();
  const [form, setForm] = useState({ email: "", password: "" });

  async function go(account: typeof form) {
    setForm(account);
    const ok = await enter(account).unwrap().catch(() => null);
    if (!ok) return;
    // Only a path of this site. "//somewhere.com" would be another one.
    openNew(next && /^\/(?!\/)/.test(next) ? next : "/");
  }

  return (
    <main className="grid min-h-svh gap-3 p-3 lg:grid-cols-[minmax(0,33rem)_1fr]">
      <div className="grid content-between gap-10 rounded-3xl bg-sheet p-6 shadow-card sm:p-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Quarterdeck, the front page" className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Logo />
          </Link>
          {ready && (
            <span className="[&_button]:bg-well">
              <DayNight />
            </span>
          )}
        </div>
        <div className="mx-auto grid w-full max-w-[25rem] gap-7">
          <div>
            <h1 className="text-[2.125rem] tracking-[-0.04em]">Welcome back</h1>
            <p className="mt-1.5 text-base text-soft">Sign in to see how the quarter goes.</p>
          </div>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void go(form);
            }}
          >
            <Field label="Email" error={errorOf(error, "email")}>
              {(p) => <Input {...p} type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </Field>
            <Field label="Password" error={errorOf(error, "password")}>
              {(p) => <Input {...p} type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
            </Field>
            {otherError(error, ["email", "password"]) && (
              <p role="alert" className="text-sm text-warn-ink">
                {otherError(error, ["email", "password"])}
              </p>
            )}
            <Button type="submit" size="lg" disabled={isLoading}>
              {isLoading ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          {!!samples.length && (
            <section aria-labelledby="samples">
              <h2 id="samples" className="text-sm font-medium tracking-normal text-soft">
                Or look around as one of them
              </h2>
              <ul className="mt-3 grid gap-2">
                {samples.map((s) => (
                  <li key={s.email}>
                    <button disabled={isLoading} onClick={() => go({ email: s.email, password: s.password })} className="group flex w-full items-center gap-3 rounded-full bg-well p-1.5 pr-5 text-left outline-none transition-colors hover:bg-groove focus-visible:ring-3 focus-visible:ring-ring/50">
                      <Face name={s.name} className="size-11" />
                      <span className="flex-1 leading-tight">
                        <span className="block font-medium">{s.name}</span>
                        <span className="block text-[0.8125rem] text-soft">{s.title}</span>
                      </span>
                      <ArrowRight className="size-4 text-soft transition-transform group-hover:translate-x-1 group-hover:text-ink" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <p className="text-sm text-soft">A sample company with made-up people, deals and numbers.</p>
      </div>
      <div className="relative isolate flex items-end overflow-hidden rounded-3xl bg-hero p-12 text-on-hero max-lg:hidden xl:p-16">
        {ready && (
          <motion.div aria-hidden className="absolute inset-0 -z-10 [mask-image:linear-gradient(#000_48%,transparent_80%)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }}>
            <Topography key={String(dark)} color={dark ? "#04331d" : "#00c46f"} lightMode={dark} lineCount={24} lineWidth={1.2} elevation={1} tilt={24} speed={0.14} glow={dark ? 0 : 0.3} fog={0.25} className="size-full" />
          </motion.div>
        )}
        <p className="max-w-[26ch] text-[clamp(2.25rem,3.5vw,3.5rem)] leading-[1.05] font-semibold tracking-[-0.045em] text-balance">See where the quarter ends while you can still change it.</p>
      </div>
    </main>
  );
}
