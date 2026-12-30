"use client";

import { toast } from "sonner";
import { count, first } from "@/lib/format";
import { messageOf } from "@/lib/problem";
import { useShip } from "@/lib/ship";
import type { Lead } from "@/lib/types";
import { useHandOutMutation } from "@/store/api";

/** Hands leads to somebody, and offers to take it back. The server says who had them before. */
export function useGive() {
  const { person, me } = useShip();
  const [hand] = useHandOutMutation();
  return async (leads: Pick<Lead, "id" | "company">[], to: string | null) => {
    try {
      const before = await hand(leads.map((l) => ({ leadId: l.id, ownerId: to }))).unwrap();
      if (!before.length) return true;
      const what = before.length === 1 ? (leads.find((l) => l.id === before[0].leadId)?.company ?? "The lead") : count(before.length, "lead");
      const who = to === null ? "nobody" : to === me.id ? "you" : first(person(to)?.name ?? "");
      toast.success(`${what} ${before.length === 1 ? "is" : "are"} with ${who} now.`, {
        duration: 8000,
        action: {
          label: "Undo",
          onClick: () =>
            hand(before)
              .unwrap()
              .then(() => toast("Everything is as it was."))
              .catch((e) => toast.error(messageOf(e))),
        },
      });
      return true;
    } catch (e) {
      toast.error(messageOf(e));
      return false;
    }
  };
}
