import type { DoingKind, LeadStatus, Segment, Source, Stage } from "./types";

export const STAGES: Record<Stage, string> = { talk: "First talk", survey: "Room survey", proposal: "Proposal", terms: "Terms", won: "Won", lost: "Lost" };
export const OPEN: Stage[] = ["talk", "survey", "proposal", "terms"];
export const isOpen = (s: Stage) => OPEN.includes(s);
export const SEGMENTS: Record<Segment, string> = { offices: "Offices", schools: "Schools", restaurants: "Restaurants", studios: "Studios", hotels: "Hotels" };
export const SOURCES: Record<Source, string> = { website: "Website", architect: "An architect", fair: "Trade fair", referral: "A customer told them", cold: "We called first" };
export const STATUS: Record<LeadStatus, string> = { new: "New", tried: "Tried", talking: "Talking", deal: "Became a deal", dropped: "Dropped" };
export const DOINGS: Record<DoingKind, string> = { call: "Call", meeting: "Meeting", email: "Email", note: "Note", move: "Moved", won: "Won", lost: "Lost" };
export const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];
