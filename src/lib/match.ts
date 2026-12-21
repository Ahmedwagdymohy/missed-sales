import { normalizeSaid } from "./normalize.ts";

export type MatchableItem = {
  id: string;
  name_en: string;
  name_ar: string | null;
  known_words: string[];
};

function wordsOf(item: MatchableItem): string[] {
  return [item.name_en, item.name_ar ?? "", ...item.known_words].map(normalizeSaid).filter(Boolean);
}

/** An item whose name or known words equal the text once both are normalised. */
export function findKnownWord<T extends MatchableItem>(items: T[], said: string): T | undefined {
  const key = normalizeSaid(said);
  if (!key) return undefined;
  return items.find((item) => wordsOf(item).includes(key));
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = previous[j];
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return previous[b.length];
}

/** 1 for the same text, 0 for nothing alike. Whole-word containment counts as a strong match. */
export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (shorter.length >= 4 && ` ${longer} `.includes(` ${shorter} `)) return 0.9;
  return 1 - levenshtein(a, b) / longer.length;
}

/** The closest item when it is close enough to be the same thing; used when the AI is unavailable. */
export function findFuzzy<T extends MatchableItem>(items: T[], said: string, threshold = 0.78): T | undefined {
  const key = normalizeSaid(said);
  let best: { item: T; score: number } | undefined;
  for (const item of items) {
    for (const word of wordsOf(item)) {
      const score = similarity(key, word);
      if (score >= threshold && (!best || score > best.score)) best = { item, score };
    }
  }
  return best?.item;
}

/** Adds a spelling to an item's known words, without duplicates, keeping the list short. */
export function withKnownWord(knownWords: string[], said: string, limit = 40): string[] {
  const key = normalizeSaid(said);
  if (!key || knownWords.some((word) => normalizeSaid(word) === key)) return knownWords;
  return [...knownWords, said].slice(-limit);
}
