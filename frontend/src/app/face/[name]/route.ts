import { createAvatar } from "@dicebear/core";
import * as notionists from "@dicebear/notionists";
import { seedOf } from "@/lib/face";

/**
 * A drawn face for a name, so nobody needs a photo. The same name always gets the same face. It is made here and not in the
 * browser, because the drawings are half a megabyte and one face is ten kilobytes.
 */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const svg = createAvatar(notionists, { seed: seedOf((await params).name), scale: 130, translateY: 8 }).toString();
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=604800" } });
}
