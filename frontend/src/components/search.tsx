"use client";

import { ChartLine, Columns3, FileText, Plus, Users, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Face } from "@/components/face";
import { Mark } from "@/components/mark";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useStill } from "@/lib/hooks";
import type { Hit } from "@/lib/types";
import { useSearchQuery } from "@/store/api";

const PLACES = [
  { title: "Report", link: "/", icon: ChartLine },
  { title: "Leads", link: "/leads", icon: Users },
  { title: "Pipeline", link: "/pipeline", icon: Columns3 },
  { title: "Team", link: "/team", icon: UsersRound },
  { title: "Papers", link: "/papers", icon: FileText },
  { title: "Add a deal", link: "/pipeline?new=deal", icon: Plus },
  { title: "Add a lead", link: "/leads?new=lead", icon: Plus },
];

/** ⌘K: finds deals, leads and people on the server, and the places of the app right here. */
export function SearchBox({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const q = useStill(text.trim(), 160);
  const { currentData: hits, data: last } = useSearchQuery(q, { skip: !open || !q });
  const found = q ? (hits ?? last) : undefined;
  const places = PLACES.filter((p) => p.title.toLowerCase().includes(text.trim().toLowerCase()));
  const go = (link: string) => {
    onOpenChange(false);
    setText("");
    router.push(link);
  };
  const group = (heading: string, list: Hit[] | undefined, people = false) =>
    !!list?.length && (
      <CommandGroup heading={heading}>
        {list.map((h) => (
          <CommandItem key={h.link} value={h.link} onSelect={() => go(h.link)} className="gap-3 py-2">
            {people ? <Face name={h.title} className="size-8" /> : <Mark name={h.title.replace(/^\d+ /, "")} className="size-8" />}
            <span className="min-w-0 flex-1 truncate font-medium">{h.title}</span>
            <span className="shrink-0 truncate text-[0.8125rem] text-soft">{h.text}</span>
          </CommandItem>
        ))}
      </CommandGroup>
    );
  return (
    <CommandDialog className="top-[14vh] rounded-2xl! sm:max-w-xl" open={open} onOpenChange={onOpenChange} title="Find" description="Find a deal, a lead or a person">
      <Command shouldFilter={false}>
        <CommandInput placeholder="A customer, a person, a town or a number" value={text} onValueChange={setText} />
        <CommandList className="max-h-[24rem]">
          <CommandEmpty>{q && !found ? "Looking..." : `Nothing is called "${text}".`}</CommandEmpty>
          {group("Deals", found?.deals)}
          {group("Leads", found?.leads)}
          {group("People", found?.people, true)}
          {!!places.length && (
            <CommandGroup heading="Go to">
              {places.map(({ title, link, icon: Icon }) => (
                <CommandItem key={title} value={title} onSelect={() => go(link)} className="gap-3 py-2">
                  <Icon className="size-4 text-soft" />
                  {title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
