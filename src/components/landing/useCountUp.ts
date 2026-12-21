"use client";
import { useEffect, useRef, useState } from "react";
import { tween } from "@/lib/motion";
import { useReducedMotion } from "./useReducedMotion";

/**
 * Counts up to a real figure. Null while the figure is unknown; from `start` (0 unless given) to the first figure, then
 * from the shown value to any later one. Whole numbers in between, exactly the target at the end.
 * With reduced motion the target is returned at once. State is set only inside rAF callbacks.
 */
export function useCountUp(target: number | null, durationMs = 1400, start = 0): number | null {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(start);
  const shown = useRef(start);

  useEffect(() => {
    if (target === null) return;
    if (reduced) {
      // Nothing animates; remember the target so a later change tweens from what was shown.
      shown.current = target;
      return;
    }
    const from = shown.current;
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      if (start === null) start = now;
      const t = durationMs > 0 ? (now - start) / durationMs : 1;
      const next = t >= 1 ? target : Math.round(tween(from, target, t));
      shown.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, reduced, durationMs]);

  return target === null ? null : reduced ? target : value;
}
