// "These are the same": joins one item into another. The same rules as public.merge_items in the database,
// for the sample café, whose merges run in the browser so each visitor sees only their own.

export type MergeItem = {
  id: string;
  name_en: string;
  name_ar: string | null;
  price: number | null;
  price_source: "owner" | "estimate" | "none";
  known_words: string[];
  stocked_at?: string | null;
};

export type Merge = { source: string; target: string };

const MAX_WORDS = 80;

/** The target's words, then the source's names and words, without repeats (ignoring case), at most 80. */
function mergedWords(target: MergeItem, source: MergeItem): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const word of [...target.known_words, source.name_en, source.name_ar, ...source.known_words]) {
    if (!word || !word.trim()) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
  }
  return words.slice(0, MAX_WORDS);
}

/** The earlier of two stocked dates; either alone; null when neither is stocked. */
function earlierStocked(a: string | null | undefined, b: string | null | undefined): string | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return new Date(a).getTime() <= new Date(b).getTime() ? a : b;
}

/**
 * The target after `source` is merged into it. Price: the target's when the owner set it, else the source's when
 * the owner set that, else the target's when it has one, else the source's. Arabic name: the target's, else the source's.
 */
export function mergedItem<T extends MergeItem>(target: T, source: MergeItem): T {
  const keepTargetPrice = target.price_source === "owner" || (target.price !== null && source.price_source !== "owner");
  return {
    ...target,
    name_ar: target.name_ar ?? source.name_ar,
    price: keepTargetPrice ? target.price : source.price,
    price_source: keepTargetPrice ? target.price_source : source.price_source,
    known_words: mergedWords(target, source),
    stocked_at: earlierStocked(target.stocked_at, source.stocked_at),
  };
}

/** Where each merged item's requests now go, following chains (a into b, then b into c, sends a to c). */
export function mergeTargets(merges: readonly Merge[]): Map<string, string> {
  const into = new Map<string, string>();
  for (const { source, target } of merges) {
    if (source === target) continue;
    into.set(source, target);
  }
  const resolved = new Map<string, string>();
  for (const source of into.keys()) {
    let target = into.get(source)!;
    const seen = new Set([source]);
    while (into.has(target) && !seen.has(target)) {
      seen.add(target);
      target = into.get(target)!;
    }
    if (target !== source) resolved.set(source, target);
  }
  return resolved;
}

/**
 * Applies merges in order to a shop's items and requests: each source's requests move to its target, the
 * target takes the source's words, price and stocked date by the rules above, and the source disappears.
 * A merge whose source or target is missing (already merged away, or deleted) is skipped.
 */
export function mergeLines<I extends MergeItem, A extends { item_id: string }>(
  items: readonly I[],
  asks: readonly A[],
  merges: readonly Merge[],
): { items: I[]; asks: A[] } {
  if (merges.length === 0) return { items: [...items], asks: [...asks] };
  const byId = new Map(items.map((item) => [item.id, item]));
  const applied: Merge[] = [];
  for (const merge of merges) {
    const source = byId.get(merge.source);
    const target = byId.get(merge.target);
    if (!source || !target || source.id === target.id) continue;
    byId.set(target.id, mergedItem(target, source));
    byId.delete(source.id);
    applied.push(merge);
  }
  const into = mergeTargets(applied);
  return {
    items: items.filter((item) => byId.has(item.id)).map((item) => byId.get(item.id)!),
    asks: asks.map((ask) => (into.has(ask.item_id) ? { ...ask, item_id: into.get(ask.item_id)! } : ask)),
  };
}
