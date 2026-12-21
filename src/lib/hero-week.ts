// The landing hero's receipt: the sample café's week reduced to what the first screen shows. Built once on the
// server, so the first HTML already holds the real figures, and the browser renders the same numbers.
import type { WeekReport } from "./report.ts";
import { normalizeSaid } from "./normalize.ts";

export type HeroRow = { id: string; name_en: string; name_ar: string | null; asks: number; lost: number | null };

export type HeroWeek = {
  /** Requests turned away in the last 7 days. */
  asks: number;
  /** Their value: asks × price, priced items only. */
  lost: number;
  /** The most costly items this week, first = the one the hero animates. */
  rows: HeroRow[];
  /** Three ways of asking for rows[0], in different scripts where it has them. */
  words: string[];
};

/** Words the hero prefers for the oat milk latte, when the item knows them: English, Arabic, Franco-Arabic. */
const PREFERRED_WORDS = ["oat latte", "حليب شوفان", "halib shofan"];

const ARABIC = /[؀-ۿ]/;

/**
 * Up to three words for the item: the preferred ones it knows first, then what customers said this week, then
 * its other known words, taking a word in a script not yet shown before another in the same script.
 */
export function heroWords(knownWords: readonly string[], saidAs: readonly string[], count = 3): string[] {
  const known = new Set(knownWords.map(normalizeSaid));
  const pool: string[] = [];
  const seen = new Set<string>();
  const add = (word: string) => {
    const key = normalizeSaid(word);
    if (!key || seen.has(key)) return;
    seen.add(key);
    pool.push(word);
  };
  for (const word of PREFERRED_WORDS) if (known.has(normalizeSaid(word))) add(word);
  saidAs.forEach(add);
  knownWords.forEach(add);

  const chosen: string[] = [];
  const scripts = new Set<boolean>();
  for (const word of pool) {
    if (chosen.length >= count) break;
    const arabic = ARABIC.test(word);
    if (!scripts.has(arabic) || chosen.length >= 2) {
      chosen.push(word);
      scripts.add(arabic);
    }
  }
  for (const word of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(word)) chosen.push(word);
  }
  // The preferred words keep their order (English, Arabic, Franco-Arabic); the rest follow the pool.
  return chosen.sort((a, b) => pool.indexOf(a) - pool.indexOf(b));
}

/** The hero's figures from the week's report: totals, the `rows` most costly items asked for, and their words. */
export function heroWeek(report: WeekReport, rows = 4): HeroWeek {
  const lines = report.lines.filter((line) => line.asks > 0).slice(0, rows);
  const first = lines[0];
  return {
    asks: report.asks,
    lost: report.lost,
    rows: lines.map((line) => ({
      id: line.item.id,
      name_en: line.item.name_en,
      name_ar: line.item.name_ar,
      asks: line.asks,
      lost: line.lost,
    })),
    words: first ? heroWords(first.item.known_words, first.saidAs) : [],
  };
}

/** Where the count-up starts: the real figure less 10%, so a paused or blocked script still shows a believable one. */
export function countStart(total: number): number {
  return Math.round(total * 0.9);
}
