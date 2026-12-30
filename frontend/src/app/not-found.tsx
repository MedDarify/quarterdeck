import Link from "next/link";
import { Sail } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center justify-items-start gap-4 px-5">
      <Sail className="size-12" />
      <h1 className="text-3xl">There is no page here</h1>
      <p className="text-soft">The address is wrong, or the page was moved.</p>
      <Link href="/" className={buttonVariants()}>
        Go to the first page
      </Link>
    </main>
  );
}
