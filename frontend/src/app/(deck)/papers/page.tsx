import type { Metadata } from "next";
import { Papers } from "@/features/papers";

export const metadata: Metadata = { title: "Papers" };

export default function Page() {
  return <Papers />;
}
