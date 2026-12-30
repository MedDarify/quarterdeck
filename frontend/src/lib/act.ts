import { toast } from "sonner";
import { messageOf } from "@/lib/problem";

/** Runs a change that has no form of its own and says how it went. True when it worked. */
export async function act(change: { unwrap: () => Promise<unknown> }, done?: string) {
  try {
    await change.unwrap();
    if (done) toast.success(done);
    return true;
  } catch (e) {
    toast.error(messageOf(e));
    return false;
  }
}

/**
 * For who comes in or goes out. "/" is the front page for one and the report for the other, so the page is loaded again, and
 * nothing of the person before stays in memory.
 */
export const openNew = (path: string) => window.location.replace(path);
