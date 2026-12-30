"use client";

import { cn } from "cn";
import { ChartLine, Check, Columns3, FileText, LogOut, RotateCcw, Search, SunMoon, Users, UsersRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "@/components/bell";
import { DayNight } from "@/components/day-night";
import { Face } from "@/components/face";
import { Logo } from "@/components/logo";
import { SearchBox } from "@/components/search";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Drawers } from "@/features/drawers";
import { act, openNew } from "@/lib/act";
import { messageOf, statusOf } from "@/lib/problem";
import { ShipContext, shipOf, useShip } from "@/lib/ship";
import { useStoreDispatch } from "@/store";
import { listen, useLeadsQuery, useLeaveMutation, useStartAgainMutation, useStartQuery } from "@/store/api";

const VIEWS = [
  { href: "/", label: "Report", icon: ChartLine },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/pipeline", label: "Pipeline", icon: Columns3 },
  { href: "/team", label: "Team", icon: UsersRound },
  { href: "/papers", label: "Papers", icon: FileText },
];

/** New leads that wait for this person: a manager has to give them to somebody, a rep has to call them. */
function useWaiting() {
  const { me, manager } = useShip();
  const { data } = useLeadsQuery();
  return data?.filter((l) => l.status === "new" && (manager ? !l.ownerId : l.ownerId === me.id)).length ?? 0;
}

function Views({ at, low }: { at: number; low?: boolean }) {
  const waiting = useWaiting();
  return (
    <nav aria-label="Views" className={cn("rounded-full bg-sheet p-1.5", low ? "grid grid-cols-5 shadow-lift ring-1 ring-ink/5" : "flex shadow-card")}>
      {VIEWS.map(({ href, label, icon: Icon }, n) => (
        <Link
          key={href}
          href={href}
          aria-current={n === at ? "page" : undefined}
          className={cn(
            "relative isolate flex items-center justify-center rounded-full font-medium text-soft outline-none transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:text-sheet",
            low ? "h-13 flex-col gap-0.5 text-[0.6875rem]" : "h-10 gap-2 px-4 lg:px-[1.125rem]",
          )}
        >
          {/* It slides only when another view opens, not when the number of leads makes its link wider. */}
          {n === at && <motion.span layoutId={low ? "at-low" : "at"} layoutDependency={at} className="absolute inset-0 -z-10 bg-ink" style={{ borderRadius: 99 }} transition={{ type: "spring", duration: 0.5, bounce: 0.2 }} />}
          {low && <Icon className="size-[1.125rem]" />}
          {label}
          {href === "/leads" && waiting > 0 && (
            <span className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-tint px-1.5 text-xs font-semibold text-tint-ink", low && "absolute top-0.5 left-1/2 ml-1 h-4 min-w-4 px-1 text-[0.625rem]")}>
              {waiting}
              <span className="sr-only"> new</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function Account() {
  const { me, company, sample, manager } = useShip();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [leave] = useLeaveMutation();
  const [startAgain, { isLoading }] = useStartAgainMutation();
  const [asking, ask] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button aria-label="Your account" className="ml-0.5 rounded-full ring-main outline-none transition-shadow hover:ring-3 focus-visible:ring-3 aria-expanded:ring-3" />
          }
        >
          <Face name={me.name} className="block size-11 max-sm:size-10" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="block text-sm font-semibold text-ink">{me.name}</span>
              <span className="block font-normal">
                {me.title}, {company}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setTheme(theme === "system" ? (resolvedTheme ?? "light") : "system")}>
            <SunMoon />
            Day and night like my computer
            {theme === "system" && <Check className="ml-auto" />}
          </DropdownMenuItem>
          {sample && manager && (
            <DropdownMenuItem onClick={() => ask(true)}>
              <RotateCcw />
              Start the sample again
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={async () => {
              if (await act(leave())) openNew("/signin");
            }}
          >
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={asking} onOpenChange={ask}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start the sample again?</AlertDialogTitle>
            <AlertDialogDescription>All deals, leads and notes are thrown away and made new, around today. People you added are removed. Everybody else has to sign in again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction disabled={isLoading} onClick={async () => (await act(startAgain(), "The sample is new again.")) && ask(false)}>
              Start again
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Deck({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const at = Math.max(0, VIEWS.findIndex((v) => v.href !== "/" && path.startsWith(v.href)));
  const [seen, setSeen] = useState({ at, from: 0 });
  if (seen.at !== at) setSeen({ at, from: at > seen.at ? 1 : -1 });
  const [searching, search] = useState(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      search((s) => !s);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);

  return (
    <>
      <a href="#main" className="no-print fixed top-2 left-2 z-50 -translate-y-20 rounded-full bg-ink px-4 py-2 text-sheet focus:translate-y-0">
        Skip to the content
      </a>
      <header className="no-print sticky top-0 z-40 bg-gradient-to-b from-page from-75% to-transparent">
        <div className="mx-auto grid h-22 max-w-[92rem] grid-cols-[1fr_auto] items-center gap-3 px-4 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
          <Link href="/" aria-label="Quarterdeck, to the report" className="w-fit rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:max-xl:[&_span]:text-[0px]">
            <Logo />
          </Link>
          <div className="max-md:hidden">
            <Views at={at} />
          </div>
          <div className="flex items-center gap-1.5 justify-self-end max-sm:[&_button]:size-10 sm:gap-2">
            <Button variant="card" size="icon" aria-label="Search" title="Search, or press Ctrl K" onClick={() => search(true)}>
              <Search className="size-[1.125rem]" />
            </Button>
            <DayNight />
            <Bell />
            <Account />
          </div>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="mx-auto max-w-[92rem] overflow-x-clip px-4 pt-3 pb-32 outline-none sm:px-8 md:pb-14 print:p-0">
        <AnimatePresence mode="popLayout" initial={false} custom={seen.from}>
          <motion.div
            key={at}
            custom={seen.from}
            variants={{
              come: (from: number) => ({ x: from * 60, opacity: 0 }),
              stay: { x: 0, opacity: 1 },
              go: (from: number) => ({ x: from * -40, opacity: 0, transition: { duration: 0.14 } }),
            }}
            initial="come"
            animate="stay"
            exit="go"
            transition={{ type: "spring", duration: 0.5, bounce: 0 }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
      <div className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden">
        <Views at={at} low />
      </div>
      <Drawers />
      <SearchBox open={searching} onOpenChange={search} />
    </>
  );
}

/** Loads who is signed in, listens for news, and draws the frame around every view. */
export function Shell({ children }: { children: React.ReactNode }) {
  const { data, error, refetch } = useStartQuery();
  const router = useRouter();
  const path = usePathname();
  const dispatch = useStoreDispatch();
  const ship = useMemo(() => (data && !error ? shipOf(data) : null), [data, error]);
  const out = statusOf(error) === 401;
  const id = ship?.me.id;

  useEffect(() => {
    if (out) openNew(`/signin${path === "/" ? "" : `?next=${encodeURIComponent(path)}`}`);
  }, [out, path]);
  useEffect(() => (id ? listen(dispatch, router.push) : undefined), [id, dispatch, router]);

  if (error && !out && !data)
    return (
      <div className="mx-auto grid min-h-svh max-w-md content-center justify-items-start gap-4 px-5">
        <Logo />
        <p>{messageOf(error)}</p>
        <Button onClick={refetch}>Try again</Button>
      </div>
    );
  if (!ship)
    return (
      <div className="grid min-h-svh place-items-center" role="status" aria-label="Loading">
        <motion.div animate={{ opacity: [1, 0.45, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
          <Logo />
        </motion.div>
      </div>
    );
  return (
    <ShipContext value={ship}>
      <Suspense>
        <Deck>{children}</Deck>
      </Suspense>
    </ShipContext>
  );
}
