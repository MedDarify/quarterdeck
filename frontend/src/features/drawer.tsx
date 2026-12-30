"use client";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

/** A panel from the right. On a phone it fills the screen. */
export function Drawer({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="no-bar gap-0 overflow-y-auto overscroll-contain bg-sheet text-[0.9375rem] shadow-lift data-[side=right]:w-full data-[side=right]:border-0 data-[side=right]:sm:inset-y-3 data-[side=right]:sm:right-3 data-[side=right]:sm:h-auto data-[side=right]:sm:w-[min(40rem,94vw)] data-[side=right]:sm:max-w-none data-[side=right]:sm:rounded-3xl">
        <SheetTitle className="sr-only">{title}</SheetTitle>
        {children}
      </SheetContent>
    </Sheet>
  );
}

export function Block({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="border-t px-5 py-5 sm:px-7">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h3 className="text-base">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}
