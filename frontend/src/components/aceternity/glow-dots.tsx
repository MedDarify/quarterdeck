"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { useInk } from "@/lib/hooks";

const GAP = 16;
const STAMP = 14;

/**
 * After Dotted Glow Background of Aceternity UI (https://ui.aceternity.com/components/dotted-glow-background). Here a dot and
 * its glow are painted once and then stamped, twenty times a second, and only while somebody can see them.
 */
export function GlowDots({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  const { ink, main } = useInk();

  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext("2d");
    if (!canvas || !pen) return;
    const scale = Math.min(devicePixelRatio, 2);

    const stamp = (radius: number, fill: (p: CanvasRenderingContext2D) => string | CanvasGradient) => {
      const c = document.createElement("canvas");
      c.width = c.height = STAMP * scale;
      const p = c.getContext("2d")!;
      p.scale(scale, scale);
      p.fillStyle = fill(p);
      p.arc(STAMP / 2, STAMP / 2, radius, 0, 7);
      p.fill();
      return c;
    };
    const dot = stamp(1.3, () => ink);
    const glow = stamp(STAMP / 2, (p) => {
      const g = p.createRadialGradient(STAMP / 2, STAMP / 2, 0.8, STAMP / 2, STAMP / 2, STAMP / 2);
      g.addColorStop(0, main);
      g.addColorStop(1, `${main}00`);
      return g;
    });

    let dots: { x: number; y: number; start: number; speed: number }[] = [];
    const draw = () => {
      pen.clearRect(0, 0, canvas.width, canvas.height);
      const now = still ? 0 : performance.now() / 1250;
      for (const d of dots) {
        const wave = Math.abs(((now * d.speed + d.start) % 2) - 1);
        pen.globalAlpha = 0.05 + 0.11 * wave;
        pen.drawImage(dot, d.x, d.y);
        if (wave < 0.8) continue;
        pen.globalAlpha = (wave - 0.8) * 0.75;
        pen.drawImage(glow, d.x, d.y);
      }
    };
    const size = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth * scale;
      canvas.height = canvas.clientHeight * scale;
      dots = [];
      for (let row = 0; row * GAP < canvas.clientHeight; row++)
        for (let x = row % 2 ? GAP / 2 : 0; x < canvas.clientWidth; x += GAP) dots.push({ x: (x - STAMP / 2) * scale, y: (row * GAP - STAMP / 2) * scale, start: Math.random() * 2, speed: 0.4 + Math.random() * 0.9 });
      draw();
    });
    let timer: ReturnType<typeof setInterval> | undefined;
    const sight = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (e.isIntersecting && !still) timer = setInterval(draw, 50);
    });
    size.observe(canvas);
    sight.observe(canvas);
    return () => {
      clearInterval(timer);
      size.disconnect();
      sight.disconnect();
    };
  }, [still, ink, main]);

  return <canvas ref={ref} aria-hidden className={className} />;
}
