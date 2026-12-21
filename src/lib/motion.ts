// Pure motion helpers for the landing hero. No React, no "@/" imports: tested with node --test.

/** Ease-out cubic on t, with t clamped to 0..1. */
export function easeOutCubic(t: number): number {
  const c = Number.isNaN(t) ? 0 : Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - c, 3);
}

/** The value between from and to at progress t (0..1), eased out. */
export function tween(from: number, to: number, t: number): number {
  const e = easeOutCubic(t);
  if (e === 1) return to;
  return from + (to - from) * e;
}

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/**
 * The order the "Heard at the counter" ticker plays real spellings in.
 * Round-robin across lines, alternating Arabic-script and other spellings where possible.
 * No spelling twice; deterministic; [] when there is nothing to play.
 */
export function buildTickerQueue(
  lines: { itemId: string; saidAs: readonly string[] }[],
  max = 12,
): { said: string; itemId: string }[] {
  const queue: { said: string; itemId: string }[] = [];
  if (lines.length === 0 || max <= 0) return queue;
  const used = new Set<string>();
  let wantArabic = true;
  let cursor = 0;

  const find = (match: (said: string) => boolean): { line: number; said: string } | null => {
    for (let step = 0; step < lines.length; step++) {
      const line = (cursor + step) % lines.length;
      for (const said of lines[line].saidAs) {
        if (said && !used.has(said) && match(said)) return { line, said };
      }
    }
    return null;
  };

  while (queue.length < max) {
    const pick = find((said) => ARABIC.test(said) === wantArabic) ?? find(() => true);
    if (!pick) break;
    used.add(pick.said);
    queue.push({ said: pick.said, itemId: lines[pick.line].itemId });
    cursor = (pick.line + 1) % lines.length;
    wantArabic = !wantArabic;
  }
  return queue;
}
