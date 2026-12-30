"use client";

import { useState } from "react";
import { useAddress } from "@/lib/link";
import { NewDealForm } from "./deal/new";
import { DealSheet } from "./deal/sheet";
import { Drawer } from "./drawer";
import { NewLeadForm } from "./lead/new";
import { LeadSheet } from "./lead/sheet";

const TITLES = { deal: "Deal", lead: "Lead", newDeal: "A new deal", newLead: "A new lead" };
type Open = { kind: keyof typeof TITLES; id: string };

/**
 * The panels on the right. They stand in the address (?deal=, ?lead=, ?new=), so every view, every notice and every link
 * somebody sends can open one, and the back button closes it.
 */
export function Drawers() {
  const { get, set } = useAddress();
  const [deal, lead, fresh, from] = [get("deal"), get("lead"), get("new"), get("from")];
  // On the papers page the address says which paper it is about.
  const now: Open | null = get("paper")
    ? null
    : fresh === "deal"
      ? { kind: "newDeal", id: from ?? "" }
      : fresh === "lead"
        ? { kind: "newLead", id: "" }
        : deal
          ? { kind: "deal", id: deal }
          : lead
            ? { kind: "lead", id: lead }
            : null;
  const [last, setLast] = useState(now); // stays while the panel slides away
  if (now && (now.kind !== last?.kind || now.id !== last.id)) setLast(now);
  const close = () => set({ deal: null, lead: null, new: null, from: null });
  const toDeal = (id: string) => set({ deal: id, lead: null, new: null, from: null });
  return (
    <Drawer title={last ? TITLES[last.kind] : ""} open={!!now} onClose={close}>
      {last?.kind === "deal" && <DealSheet key={last.id} id={last.id} onClose={close} />}
      {last?.kind === "lead" && <LeadSheet key={last.id} id={last.id} onClose={close} onDeal={toDeal} />}
      {last?.kind === "newDeal" && <NewDealForm key={last.id} from={last.id || undefined} onDone={toDeal} />}
      {last?.kind === "newLead" && <NewLeadForm onDone={(id) => set({ new: null, lead: id })} />}
    </Drawer>
  );
}
