"use client";

import { createContext, useContext } from "react";
import type { Person, Start } from "./types";

/** What every view needs: who I am, who the others are, the quarters and the price list. */
export type Ship = Start & { person: (id: string | null | undefined) => Person | undefined; sellers: Person[]; manager: boolean };

export function shipOf(start: Start): Ship {
  const all = new Map(start.people.map((p) => [p.id, p]));
  return { ...start, person: (id) => (id ? all.get(id) : undefined), sellers: start.people.filter((p) => p.sells), manager: start.me.role === "manager" };
}

export const ShipContext = createContext<Ship | null>(null);

export function useShip() {
  const ship = useContext(ShipContext);
  if (!ship) throw new Error("useShip works only inside the shell");
  return ship;
}
