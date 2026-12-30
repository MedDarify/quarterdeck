"use client";

import { cn } from "cn";
import { Plus, UserRound, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Face, NoFace } from "@/components/face";
import { Find } from "@/components/find";
import { Mark } from "@/components/mark";
import { Count } from "@/components/num";
import { PeoplePick } from "@/components/people-pick";
import { Pick } from "@/components/pick";
import { Rise } from "@/components/rise";
import { SortHead, useSorted } from "@/components/sorted";
import { Empty, Head, Trouble, Wait } from "@/components/state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useGive } from "@/features/lead/give";
import { StatusMark } from "@/features/lead/status";
import { count, first, near, usd0, usdShort } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { useShip } from "@/lib/ship";
import type { Lead, LeadStatus } from "@/lib/types";
import { keys, SEGMENTS, SOURCES, STATUS } from "@/lib/words";
import { useLeadsQuery } from "@/store/api";

type Part = LeadStatus | "open";
const isOpen = (l: Lead) => l.status === "new" || l.status === "tried" || l.status === "talking";
const inPart = (part: Part) => (l: Lead) => (part === "open" ? isOpen(l) : l.status === part);

/** Every step a lead can be at, as a card. The black one is what the list shows. */
function Steps({ leads, part, onChange }: { leads: Lead[]; part: Part; onChange: (p: Part) => void }) {
  const parts: Part[] = ["open", "new", "tried", "talking", ...(leads.some((l) => l.status === "deal") ? (["deal"] as const) : []), "dropped"];
  return (
    <div role="group" aria-label="Which leads" className="no-bar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-6 -mb-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:gap-4 lg:overflow-visible lg:px-0">
      {parts.map((p) => {
        const here = leads.filter(inPart(p));
        const on = p === part;
        return (
          <button
            key={p}
            aria-pressed={on}
            onClick={() => onChange(p)}
            className={cn("relative isolate min-w-36 flex-1 snap-start rounded-2xl bg-sheet px-5 py-[1.125rem] text-left shadow-card outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50", on ? "text-on-hero" : "hover:bg-[color-mix(in_oklab,var(--sheet),var(--ink)_4%)]")}
          >
            {on && <motion.span layoutId="part" className="absolute inset-0 -z-10 bg-hero" style={{ borderRadius: 24 }} transition={{ type: "spring", duration: 0.5, bounce: 0.16 }} />}
            <span className={cn("block text-sm font-medium", on ? "text-hero-soft" : "text-soft")}>{p === "open" ? "All open" : STATUS[p]}</span>
            <span className="mt-1.5 flex items-baseline justify-between gap-2">
              <Count value={here.length} className="text-[2rem] leading-none font-semibold tracking-[-0.045em]" />
              <span className={cn("text-sm", on ? "text-hero-soft" : "text-soft")}>{usdShort(here.reduce((s, l) => s + l.guess, 0))}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const COLUMNS = {
  company: (l: Lead) => l.company,
  rooms: (l: Lead) => l.rooms,
  guess: (l: Lead) => l.guess,
  made: (l: Lead) => Date.parse(l.madeAt),
};

function Table({ rows, chosen, setChosen, mayChoose }: { rows: Lead[]; chosen: Set<string>; setChosen: (s: Set<string>) => void; mayChoose: (l: Lead) => boolean }) {
  const { set } = useAddress();
  const { person, today } = useShip();
  const { sorted, sort, press } = useSorted(rows, COLUMNS, { by: "made", down: true });
  const can = sorted.filter(mayChoose);
  const all = can.length > 0 && can.every((l) => chosen.has(l.id));
  const turn = (id: string, on: boolean) => {
    const next = new Set(chosen);
    if (on) next.add(id);
    else next.delete(id);
    setChosen(next);
  };
  const head = { sort, press };
  return (
    <table className="w-full border-separate border-spacing-0">
      <thead className="text-left text-[0.8125rem] text-soft">
        <tr>
          <th scope="col" className="w-14 pl-5 max-md:hidden">
            <Checkbox aria-label="Choose all" checked={all} indeterminate={!all && can.some((l) => chosen.has(l.id))} disabled={!can.length} onCheckedChange={(on) => setChosen(on ? new Set(can.map((l) => l.id)) : new Set())} />
          </th>
          <SortHead by="company" className="max-md:pl-4" {...head}>
            Company
          </SortHead>
          <th scope="col" className="font-normal max-lg:hidden">
            What they need
          </th>
          <SortHead by="rooms" right className="pr-6 max-xl:hidden" {...head}>
            Rooms
          </SortHead>
          <SortHead by="guess" right className="md:pr-6" {...head}>
            Worth
          </SortHead>
          <th scope="col" className="font-normal max-md:hidden">
            Status
          </th>
          <SortHead by="made" className="max-md:hidden" {...head}>
            Came
          </SortHead>
          <th scope="col" className="font-normal max-md:sr-only">
            With
          </th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((l) => {
          const owner = person(l.ownerId);
          const on = chosen.has(l.id);
          const cell = cn("h-[4.25rem] border-t border-line py-2.5 align-middle transition-colors", on ? "bg-tint/60" : "group-hover:bg-well");
          return (
            <tr key={l.id} onClick={() => set({ lead: l.id }, "push")} className="group cursor-pointer">
              <td className={cn(cell, "pl-5 max-md:hidden")} onClick={(e) => e.stopPropagation()}>
                <span className="grid w-9">{mayChoose(l) && <Checkbox aria-label={`Choose ${l.company}`} checked={on} onCheckedChange={(v) => turn(l.id, v === true)} />}</span>
              </td>
              <td className={cn(cell, "pr-4 max-md:w-full max-md:max-w-0 max-md:pl-4")}>
                <span className="flex items-center gap-3">
                  <Mark name={l.company} />
                  <span className="min-w-0">
                    <button className="block max-w-full truncate text-left font-medium outline-none group-hover:underline group-hover:underline-offset-4 focus-visible:underline focus-visible:underline-offset-4">{l.company}</button>
                    <span className="block truncate text-[0.8125rem] text-soft">
                      {l.contact}
                      {l.contactRole && `, ${l.contactRole.toLowerCase()}`}
                    </span>
                    <span className="mt-1.5 flex items-center gap-2 text-[0.8125rem] text-soft md:hidden">
                      <StatusMark status={l.status} /> {near(l.madeAt.slice(0, 10), today)}
                    </span>
                  </span>
                </span>
              </td>
              <td className={cn(cell, "w-[34%] max-w-0 pr-8 max-lg:hidden")}>
                <span className="block truncate">{l.need}</span>
                <span className="block truncate text-[0.8125rem] text-soft">
                  {SEGMENTS[l.segment]} in {l.city}. {SOURCES[l.source]}.
                </span>
              </td>
              <td className={cn(cell, "pr-6 text-right max-xl:hidden")}>{l.rooms}</td>
              <td className={cn(cell, "text-right font-medium whitespace-nowrap max-md:pl-3 md:pr-6")} title={usd0(l.guess)}>
                {usdShort(l.guess)}
              </td>
              <td className={cn(cell, "pr-4 max-md:hidden")}>
                <StatusMark status={l.status} />
              </td>
              <td className={cn(cell, "pr-4 text-sm whitespace-nowrap text-soft max-md:hidden")}>{near(l.madeAt.slice(0, 10), today)}</td>
              <td className={cn(cell, "pr-5 max-md:pl-3")}>
                <span className="flex items-center gap-2 whitespace-nowrap">
                  {owner ? <Face name={owner.name} className="size-7" /> : <NoFace className="size-7" />}
                  <span className={cn("text-sm max-xl:sr-only", !owner && "text-soft")}>{owner ? first(owner.name) : "Nobody yet"}</span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** What to do with the chosen leads. A manager gives them to anybody, a rep takes free ones or gives back their own. */
function Bar({ leads, done }: { leads: Lead[]; done: () => void }) {
  const { sellers, manager, me } = useShip();
  const give = useGive();
  const hand = async (to: string | null) => (await give(leads, to)) && done();
  const mine = leads.some((l) => l.ownerId === me.id);
  const free = leads.some((l) => !l.ownerId);
  return (
    <Rise show={leads.length > 0} label="The chosen leads">
      <span className="pr-1 pl-4 font-medium whitespace-nowrap" aria-live="polite">
        {leads.length} <span className="max-sm:sr-only">chosen</span>
      </span>
      {manager ? (
        <>
          <span className="text-white/60 max-sm:sr-only">Give to</span>
          <span className="flex gap-1">
            {sellers.map((p) => (
              <Tooltip key={p.id}>
                <TooltipTrigger render={<motion.button whileHover={{ y: -5, scale: 1.12 }} whileTap={{ scale: 0.94 }} transition={{ type: "spring", duration: 0.3, bounce: 0.4 }} aria-label={`Give to ${p.name}`} onClick={() => void hand(p.id)} className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-[#00c46f]" />}>
                  <Face name={p.name} className="block size-10" />
                </TooltipTrigger>
                <TooltipContent>{first(p.name)}</TooltipContent>
              </Tooltip>
            ))}
            {leads.some((l) => l.ownerId) && (
              <Tooltip>
                <TooltipTrigger render={<button aria-label="Give to nobody" onClick={() => void hand(null)} className="grid size-10 place-items-center rounded-full border-[1.5px] border-dashed border-white/45 text-white/70 outline-none hover:text-white focus-visible:ring-3 focus-visible:ring-[#00c46f]" />}>
                  <UserRound className="size-5" />
                </TooltipTrigger>
                <TooltipContent>Nobody</TooltipContent>
              </Tooltip>
            )}
          </span>
        </>
      ) : (
        <>
          {free && (
            <Button className="bg-[#00c46f] text-[#04140b] hover:bg-[#33d58d]" onClick={() => void hand(me.id)}>
              I take {leads.length === 1 ? "it" : "them"}
            </Button>
          )}
          {mine && (
            <Button className="bg-white/14 text-white hover:bg-white/22" onClick={() => void hand(null)}>
              Give back
            </Button>
          )}
        </>
      )}
      <button aria-label="Choose none" onClick={done} className="grid size-10 place-items-center rounded-full text-white/70 outline-none hover:bg-white/12 hover:text-white focus-visible:ring-3 focus-visible:ring-[#00c46f]">
        <X className="size-5" />
      </button>
    </Rise>
  );
}

export function Leads() {
  const { get, set } = useAddress();
  const { me, manager } = useShip();
  const { data, error, refetch } = useLeadsQuery();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const part = (get("status") ?? "open") as Part;
  const [owner, kind] = [get("owner") === "me" ? me.id : get("owner"), get("kind")];

  const words = text.trim().toLowerCase();
  const around = (data ?? []).filter(
    (l) =>
      (!owner || (owner === "none" ? !l.ownerId : l.ownerId === owner)) &&
      (!kind || l.segment === kind) &&
      (!words || [l.company, l.contact, l.city, l.need].some((t) => t.toLowerCase().includes(words))),
  );
  const rows = around.filter(inPart(part));
  const mayChoose = (l: Lead) => isOpen(l) && (manager || !l.ownerId || l.ownerId === me.id);
  // What the filter hides is not chosen any more, so nobody gives away a lead they do not see.
  const chosen = rows.filter((l) => picked.has(l.id) && mayChoose(l));

  const waiting = data?.filter((l) => l.status === "new" && (manager ? !l.ownerId : l.ownerId === me.id)).length ?? 0;
  const free = data?.filter((l) => isOpen(l) && !l.ownerId).length ?? 0;
  const filtered = !!(owner || kind || words);
  return (
    <div className="grid gap-4">
      <Head
        title="Leads"
        right={
          <>
            <Find label="Find a company or a town" value={text} onChange={setText} className="w-72 max-sm:w-full" />
            <Button onClick={() => set({ new: "lead" }, "push")} className="max-sm:hidden">
              <Plus strokeWidth={2.4} />
              New lead
            </Button>
          </>
        }
      >
        {!data ? "\u00a0" : waiting ? (manager ? `${count(waiting, "new lead")} ${waiting === 1 ? "waits" : "wait"} for somebody to call.` : `${count(waiting, "new lead")} ${waiting === 1 ? "waits" : "wait"} for your first call.`) : "No new lead is waiting."}
      </Head>
      {data ? (
        <>
          <Steps leads={around} part={part} onChange={(p) => set({ status: p === "open" ? null : p })} />
          <div className="flex flex-wrap items-center gap-2.5">
            <PeoplePick who={owner === "none" ? undefined : owner} onChange={(v) => set({ owner: v })} />
            <Button variant={owner === "none" ? "ink" : "card"} aria-pressed={owner === "none"} onClick={() => set({ owner: owner === "none" ? null : "none" })}>
              With nobody
              <span className={owner === "none" ? "opacity-70" : "text-soft"}>{free}</span>
            </Button>
            <Pick look="card" label="Kind of place" none="All kinds" value={(kind ?? "") as keyof typeof SEGMENTS | ""} onChange={(v) => set({ kind: v })} options={keys(SEGMENTS).map((k) => ({ value: k, label: SEGMENTS[k] }))} />
            <Button size="icon" aria-label="New lead" onClick={() => set({ new: "lead" }, "push")} className="sm:hidden">
              <Plus strokeWidth={2.4} />
            </Button>
          </div>
          <section aria-label="The leads" className="overflow-hidden rounded-2xl bg-sheet pt-2 shadow-card">
            {rows.length ? (
              <Table rows={rows} chosen={new Set(chosen.map((l) => l.id))} setChosen={setPicked} mayChoose={mayChoose} />
            ) : (
              <Empty title={filtered ? "No lead looks like that" : "Nothing here"} className="m-4">
                {filtered ? (
                  <Button variant="link" className="mt-1" onClick={() => (setText(""), set({ owner: null, kind: null }))}>
                    Take the filters away
                  </Button>
                ) : (
                  "Leads from the website land here on their own. You can also add one."
                )}
              </Empty>
            )}
          </section>
          <Bar leads={chosen} done={() => setPicked(new Set())} />
        </>
      ) : error ? (
        <Trouble error={error} again={refetch} />
      ) : (
        <Wait rows={8} className="h-16 rounded-xl" />
      )}
    </div>
  );
}
