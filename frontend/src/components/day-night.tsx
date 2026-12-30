"use client";

import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";

/** Turns day into night. The new light grows out of the button as a circle, after the theme toggler of Magic UI. */
export function DayNight() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  function turn(e: React.MouseEvent<HTMLElement>) {
    const change = () => flushSync(() => setTheme(dark ? "light" : "dark"));
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    void document.startViewTransition(change).ready.then(() =>
      document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 480, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }),
    );
  }
  const Icon = dark ? Sun : Moon;
  return (
    <Button variant="card" size="icon" aria-label={dark ? "Turn on the light" : "Turn off the light"} onClick={turn}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={dark ? "sun" : "moon"} initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ duration: 0.25 }}>
          <Icon className="size-[1.125rem]" />
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
