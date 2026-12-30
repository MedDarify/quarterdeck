"use client";

import { motion } from "motion/react";
import { Fragment } from "react";

/** The headline of the free hero section of Aceternity UI (https://ui.aceternity.com/blocks/hero-sections): its words come in one after the other. */
export function Words({ text, className }: { text: string; className?: string }) {
  return (
    <h1 aria-label={text} className={className}>
      {text.split(" ").map((word, i) => (
        <Fragment key={i}>
          <motion.span
            aria-hidden
            initial={{ opacity: 0, filter: "blur(6px)", y: 14 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 + i * 0.055, ease: "easeOut" }}
            className="inline-block"
          >
            {word}
          </motion.span>{" "}
        </Fragment>
      ))}
    </h1>
  );
}

/** What stands under the words comes a moment later. */
export function After({ delay = 0.7, className, children }: { delay?: number; className?: string; children: React.ReactNode }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
