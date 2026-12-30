"use client";

import { cn } from "cn";
import { ChartPie, Download, FileSignature, PhoneCall, Printer, Wallet } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import Folder from "@/components/bits/Folder";
import { Field } from "@/components/field";
import { Pick } from "@/components/pick";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Button, buttonVariants } from "@/components/ui/button";
import { usdShort } from "@/lib/format";
import { useInk, useReady } from "@/lib/hooks";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import { isOpen, STAGES } from "@/lib/words";
import { useDealsQuery, useLeadsQuery, usePaperQuery } from "@/store/api";
import { Sheet } from "./sheet";

const KINDS = [
  { id: "report", title: "Report", text: "The quarter on one sheet", icon: ChartPie, folder: "Reports" },
  { id: "proposal", title: "Proposal", text: "For the customer to sign", icon: FileSignature, folder: "Proposals" },
  { id: "brief", title: "Call brief", text: "To read before the first call", icon: PhoneCall, folder: "Call briefs" },
  { id: "commission", title: "Commission", text: "What a person earned, deal by deal", icon: Wallet, folder: "Statements" },
] as const;
type Kind = (typeof KINDS)[number]["id"];
type Choice = { value: string; label: string; note: string };

/** What each kind of paper can be about, the most useful first. */
function useChoices(kind: Kind): Choice[] | undefined {
  const { quarters, sellers, manager, me } = useShip();
  const { data: deals } = useDealsQuery({}, { skip: kind !== "proposal" });
  const { data: leads } = useLeadsQuery(undefined, { skip: kind !== "brief" });
  return useMemo(() => {
    if (kind === "report") return quarters.map((q, i) => ({ value: q.starts, label: q.label, note: i ? q.span : "now" }));
    if (kind === "commission") return sellers.filter((p) => manager || p.id === me.id).map((p) => ({ value: p.id, label: p.name, note: "" }));
    if (kind === "brief") return leads?.filter((l) => l.status === "new" || l.status === "tried" || l.status === "talking").sort((a, b) => b.madeAt.localeCompare(a.madeAt)).map((l) => ({ value: l.id, label: l.company, note: l.city }));
    return deals?.filter((d) => isOpen(d.stage) || d.stage === "won").sort((a, b) => Number(isOpen(b.stage)) - Number(isOpen(a.stage)) || b.weighted - a.weighted).map((d) => ({ value: d.id, label: d.name, note: `${usdShort(d.cents)}, ${STAGES[d.stage].toLowerCase()}` }));
  }, [kind, quarters, sellers, manager, me.id, leads, deals]);
}

/** Paper in a folder. It opens when it is pressed, and a sheet that is pressed lies on the table. */
function Shelf({ label, choices, onPick }: { label: string; choices: Choice[]; onPick: (value: string) => void }) {
  const ink = useInk();
  const ready = useReady();
  const first = choices.slice(0, 5);
  return (
    <div className="grid h-60 place-items-center max-lg:hidden">
      {ready && !!first.length && (
        <Folder
          key={`${label}${ink.dark}${first[0].value}`}
          label={label}
          items={first.map((c) => ({ title: c.label, description: c.note }))}
          color={ink.dark ? "#19cf80" : "#00a562"}
          paperColor="#ffffff"
          variant="solid"
          theme={ink.dark ? "dark" : "light"}
          size={0.78}
          zoomOnClick={false}
          draggable={false}
          onItemClick={(_, i) => onPick(first[i].value)}
        />
      )}
    </div>
  );
}

const KEYS: Record<Kind, "quarter" | "deal" | "lead" | "who"> = { report: "quarter", proposal: "deal", brief: "lead", commission: "who" };

export function Papers() {
  const { get, set } = useAddress();
  const { quarters, sellers } = useShip();
  const kind = KINDS.find((k) => k.id === get("paper")) ?? KINDS[0];
  const key = KEYS[kind.id];
  const choices = useChoices(kind.id);
  const chosen = get(key) ?? choices?.[0]?.value;
  const quarter = get("quarter") ?? quarters[0].starts;
  const who = get("who");
  const about: Record<string, string | undefined> = kind.id === "report" ? { quarter, who } : kind.id === "commission" ? { who: chosen, quarter } : { [key]: chosen };
  const { currentData: paper, error, refetch } = usePaperQuery({ kind: kind.id, about }, { skip: !chosen });
  const file = `/api/papers/${kind.id}.pdf?${new URLSearchParams(Object.entries(about).filter((e): e is [string, string] => !!e[1]))}`;
  const pick = (value: string) => set({ paper: kind.id, [key]: kind.id === "report" && value === quarters[0].starts ? null : value });
  const turn = (id: Kind) => set({ paper: id, quarter: null, who: null, deal: null, lead: null });

  // On a phone the kinds lie side by side, and the chosen one may be outside the screen.
  const kinds = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [box, on] = [kinds.current, kinds.current?.querySelector<HTMLElement>("[aria-pressed=true]")];
    if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  }, [kind.id]);

  return (
    <div className="grid gap-4 print:block">
      <div className="no-print">
        <Head
          title="Papers"
          right={
            <>
              <Button variant="card" disabled={!paper} onClick={() => print()}>
                <Printer />
                Print
              </Button>
              <a href={file} download aria-disabled={!paper} className={cn(buttonVariants(), !paper && "pointer-events-none opacity-50")}>
                <Download />
                Download the PDF
              </a>
            </>
          }
        >
          Sheets to print, to send or to sign, always with the figures of this minute.
        </Head>
      </div>
      <div className="mt-2 grid items-start gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] print:block">
        <div className="no-print grid gap-3 lg:sticky lg:top-24">
          <div ref={kinds} role="group" aria-label="Kind of paper" className="no-bar relative -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-6 -mb-5 lg:mx-0 lg:mb-0 lg:grid lg:overflow-visible lg:p-0">
            {KINDS.map(({ id, title, text, icon: Icon }) => {
              const on = id === kind.id;
              return (
                <button
                  key={id}
                  aria-pressed={on}
                  onClick={() => turn(id)}
                  className={cn("relative isolate flex min-w-60 snap-start items-center gap-3.5 rounded-2xl bg-sheet p-4 text-left shadow-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50", on ? "text-on-hero" : "hover:bg-[color-mix(in_oklab,var(--sheet),var(--ink)_4%)]")}
                >
                  {on && <motion.span layoutId="paper" className="absolute inset-0 -z-10 bg-hero" style={{ borderRadius: 24 }} transition={{ type: "spring", duration: 0.5, bounce: 0.14 }} />}
                  <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", on ? "bg-hero-lit text-[#04140b]" : "bg-tint text-tint-ink")}>
                    <Icon className="size-5" />
                  </span>
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className={cn("block text-[0.8125rem]", on ? "text-hero-soft" : "text-soft")}>{text}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <section aria-label="What it is about" className="grid gap-4 rounded-2xl bg-sheet p-5 shadow-card">
            {!!choices?.length && <Shelf label={kind.folder} choices={choices} onPick={pick} />}
            <Field label={{ report: "Quarter", proposal: "Deal", brief: "Lead", commission: "Person" }[kind.id]}>
              {(p) => <Pick {...p} className="w-full" value={chosen ?? ""} onChange={(v) => v && pick(v)} options={(choices ?? []).map((c) => ({ value: c.value, label: <span className="truncate">{c.label} {c.note && <span className="text-soft">{c.note}</span>}</span> }))} />}
            </Field>
            {kind.id === "report" && <Field label="Whose deals">{(p) => <Pick {...p} className="w-full" none="Everybody" value={who ?? ""} onChange={(v) => set({ who: v })} options={sellers.map((s) => ({ value: s.id, label: s.name }))} />}</Field>}
            {kind.id === "commission" && (
              <Field label="Quarter">{(p) => <Pick {...p} className="w-full" value={quarter} onChange={(v) => set({ quarter: v === quarters[0].starts ? null : v })} options={quarters.map((q) => ({ value: q.starts, label: q.label }))} />}</Field>
            )}
          </section>
        </div>
        {paper ? (
          <motion.div key={file} initial={{ opacity: 0, y: 26, rotate: 0.6 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", duration: 0.55, bounce: 0.12 }} className="print:transform-none! print:opacity-100!">
            <Sheet paper={paper} />
          </motion.div>
        ) : error ? (
          <Trouble error={error} again={refetch} />
        ) : choices && !chosen ? (
          <Empty title="There is nothing to write about yet" className="bg-sheet" />
        ) : (
          <Wait className="mx-auto h-[60rem] max-w-[52rem] rounded-lg" />
        )}
      </div>
    </div>
  );
}
