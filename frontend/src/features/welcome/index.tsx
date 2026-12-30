"use client";

import { cn } from "cn";
import { ArrowRight, Check, X } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GlowDots } from "@/components/aceternity/glow-dots";
import { After, Words } from "@/components/aceternity/words";
import { DayNight } from "@/components/day-night";
import { Logo } from "@/components/logo";
import { Mark } from "@/components/mark";
import { Money } from "@/components/num";
import { Button, buttonVariants } from "@/components/ui/button";
import { act, openNew } from "@/lib/act";
import { usdShort } from "@/lib/format";
import { useReady } from "@/lib/hooks";
import { useEnterMutation, useSamplesQuery } from "@/store/api";
import { adds, type Answer, DEALS, ending, QUOTA } from "./ending";
import { Way } from "./way";

function Top() {
  const ready = useReady();
  return (
    <header className="flex h-22 items-center justify-between">
      <Logo />
      <div className="flex items-center gap-2">
        {ready && <DayNight />}
        <Link href="/signin" className={buttonVariants({ variant: "card" })}>
          Sign in
        </Link>
      </div>
    </header>
  );
}

/** Opens the sample company with one press. Where there is no sample, it leads to the sign-in page. */
function Try({ className }: { className?: string }) {
  const { data: samples, isError } = useSamplesQuery();
  const [enter, { isLoading, isSuccess }] = useEnterMutation();
  const one = samples?.[0];
  const none = isError || (!!samples && !one);
  return (
    <Button
      size="lg"
      className={className}
      disabled={isLoading || isSuccess}
      onClick={async () => {
        if (!one) openNew("/signin");
        else if (await act(enter({ email: one.email, password: one.password }))) openNew("/");
      }}
    >
      {isLoading || isSuccess ? "Opening..." : none ? "Sign in" : "Try it with a sample company"}
      <ArrowRight />
    </Button>
  );
}

/** The numbers on their way to new ones, so the line bends and does not jump. */
function useGlide(goal: number[]) {
  const [now, set] = useState(goal);
  const still = useReducedMotion();
  const last = useRef(goal);
  const key = goal.join();
  useEffect(() => {
    const to = key.split(",").map(Number);
    const from = last.current;
    const run = animate(0, 1, {
      type: "spring",
      duration: still ? 0 : 0.8,
      bounce: 0.28,
      onUpdate: (t) => {
        last.current = to.map((v, i) => from[i] + (v - from[i]) * t);
        set(last.current);
      },
    });
    return () => run.stop();
  }, [key, still]);
  return now;
}

/** The front page: the sentence, to try out. Win or lose the four open deals, and the end of the quarter moves. */
export function Welcome() {
  const [answers, set] = useState<Answer[]>([undefined, undefined, undefined, undefined]);
  const goal = adds(answers);
  const parts = useGlide(goal);
  const end = ending(goal);
  const gap = end - QUOTA;
  return (
    <main className="relative isolate overflow-clip px-4 pb-10 sm:px-8">
      <GlowDots className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem] w-full [mask-image:radial-gradient(70%_70%_at_50%_30%,#000,transparent)]" />
      <div className="mx-auto max-w-[80rem]">
        <Top />
        <div className="mx-auto max-w-[58rem] pt-6 text-center">
          <Words text="See where the quarter ends while you can still change it." className="text-[clamp(2.25rem,5vw,4.25rem)] leading-[1.03] tracking-[-0.052em] text-balance" />
          <After className="mt-5">
            <p className="mx-auto max-w-[34rem] text-lg text-pretty text-soft">Quarterdeck shows what is booked, what is still open and which deals need somebody today.</p>
            <Try className="mt-6" />
          </After>
        </div>
        <After delay={0.75} className="mt-9 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_25.5rem]">
          <section aria-label="Where the quarter ends" className="flex flex-col rounded-3xl bg-sheet p-5 shadow-card sm:p-7">
            <div aria-live="polite" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <div>
                <p className="text-soft">The quarter ends at</p>
                <p className="text-[2.75rem] leading-none font-semibold tracking-[-0.05em]">
                  <Money cents={end * 100} />
                </p>
              </div>
              <p className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors duration-300", gap < 0 ? "bg-warn-soft text-warn-ink" : "bg-tint text-tint-ink")}>
                {usdShort(Math.abs(gap) * 100)} {gap < 0 ? "short of the quota" : "over the quota"}
              </p>
            </div>
            <div className="mt-5 flex-1">
              <Way parts={parts} />
            </div>
          </section>
          <section aria-labelledby="open" className="flex flex-col rounded-3xl bg-hero p-5 text-on-hero shadow-card sm:p-7">
            <h2 id="open" className="text-[1.375rem]">
              Four deals are still open
            </h2>
            <p className="mt-1 text-hero-soft">Win or lose them, and watch the line.</p>
            <ul className="mt-4 grid flex-1 content-between gap-2.5">
              {DEALS.map((d, i) => (
                <li key={d.name} className="flex items-center gap-2 border-t sm:gap-3 border-on-hero/12 pt-2.5">
                  <Mark name={d.name} className="size-10" />
                  <div className="min-w-0 flex-1 pl-1 sm:pl-0">
                    <p className="truncate font-medium">{d.name}</p>
                    <p className="text-sm text-hero-soft">
                      {usdShort(d.worth * 100)}, {answers[i] === "won" ? "won" : answers[i] === "lost" ? "lost" : `a ${d.chance * 100}% chance`}
                    </p>
                  </div>
                  {(["won", "lost"] as const).map((a) => {
                    const on = answers[i] === a;
                    const Icon = a === "won" ? Check : X;
                    return (
                      <motion.button
                        key={a}
                        whileTap={{ scale: 0.88 }}
                        aria-pressed={on}
                        aria-label={`${d.name} is ${a}`}
                        title={a === "won" ? "Win it" : "Lose it"}
                        onClick={() => set((old) => old.map((x, n) => (n !== i ? x : x === a ? undefined : a)))}
                        className={cn("grid size-11 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-on-hero/60", on ? (a === "won" ? "bg-hero-lit text-[#04140b]" : "bg-[#f0532d] text-white") : "bg-on-hero/10 hover:bg-on-hero/20")}
                      >
                        <Icon className="size-5" strokeWidth={2.4} />
                      </motion.button>
                    );
                  })}
                </li>
              ))}
            </ul>
          </section>
        </After>
      </div>
    </main>
  );
}
