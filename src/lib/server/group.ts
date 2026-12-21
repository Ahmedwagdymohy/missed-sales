import "server-only";
import { adminBackend } from "./admin";
import { groupWithAi } from "./ai";
import { findFuzzy, findKnownWord, withKnownWord } from "../match";
import { normalizeSaid } from "../normalize";

type ItemRow = {
  id: string;
  name_en: string;
  name_ar: string | null;
  price: number | null;
  price_source: string;
  known_words: string[];
};

export type Shop = { id: string; name: string; kind: string; currency: string; is_demo: boolean };

export type GroupResult = {
  item: { id: string; name_en: string; name_ar: string | null };
  matchedBy: "known" | "ai" | "fuzzy" | "new";
  isNew: boolean;
};

export class GroupError extends Error {}

function publicItem(item: ItemRow): GroupResult["item"] {
  return { id: item.id, name_en: item.name_en, name_ar: item.name_ar };
}

/** Finds or creates the item these words belong to: known word first, then the AI, then a fuzzy match. */
export async function groupSaid(shop: Shop, said: string): Promise<GroupResult> {
  const backend = adminBackend();
  const { data, error } = await backend
    .from("items")
    .select("id, name_en, name_ar, price, price_source, known_words")
    .eq("shop_id", shop.id);
  if (error) throw new GroupError(`Could not read items: ${error.code}`);
  const items = (data ?? []) as ItemRow[];

  const known = findKnownWord(items, said);
  if (known) return { item: publicItem(known), matchedBy: "known", isNew: false };

  const verdict = await groupWithAi(said, items, shop);
  let target: ItemRow | undefined;
  let matchedBy: GroupResult["matchedBy"];

  if (verdict?.kind === "match") {
    target = items.find((item) => item.id === verdict.itemId);
    matchedBy = "ai";
  } else if (!verdict) {
    target = findFuzzy(items, said);
    matchedBy = target ? "fuzzy" : "new";
  } else {
    // The AI calls it new; still catch a duplicate by its suggested name.
    target = findKnownWord(items, verdict.nameEn);
    matchedBy = "ai";
  }

  if (target) {
    const words = withKnownWord(target.known_words, said);
    if (words !== target.known_words) {
      const update = await backend.from("items").update({ known_words: words }).eq("id", target.id);
      if (update.error) console.error("Could not save known word", update.error.code);
    }
    return { item: publicItem(target), matchedBy: matchedBy!, isNew: false };
  }

  const fallbackName = said.slice(0, 1).toUpperCase() + said.slice(1);
  const insert = await backend
    .from("items")
    .insert({
      shop_id: shop.id,
      name_en: verdict?.kind === "new" ? verdict.nameEn : fallbackName.slice(0, 80),
      name_ar: verdict?.kind === "new" ? verdict.nameAr : null,
      price: verdict?.kind === "new" ? verdict.price : null,
      price_source: verdict?.kind === "new" && verdict.price !== null ? "estimate" : "none",
      known_words: normalizeSaid(said) ? [said] : [],
    })
    .select("id, name_en, name_ar")
    .single();
  if (insert.error || !insert.data) throw new GroupError(`Could not create item: ${insert.error?.code}`);
  return { item: insert.data as GroupResult["item"], matchedBy: verdict ? "ai" : "new", isNew: true };
}
