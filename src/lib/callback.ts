// "Tell me when it's back": a customer's phone number, kept for one message when the item is in stock.
// Pure, so it runs under plain `node --test`. The number is personal data: kept 30 days, seen only by
// the owner and managers, never exported. The message goes out through a wa.me link the owner taps.
import type { Lang } from "./i18n.ts";

/** Days a number is kept, from when it was given. The database refuses to show older ones and deletes them. */
export const CALLBACK_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Country calling codes for the shop currencies that belong to one country. The euro spans many, so it has none. */
export const CALLING_CODES: Readonly<Record<string, string>> = {
  USD: "1", CAD: "1", GBP: "44", EGP: "20", SAR: "966", AED: "971", QAR: "974", MAD: "212", TRY: "90",
  INR: "91", PKR: "92", NGN: "234", KES: "254", ZAR: "27", MXN: "52", BRL: "55", AUD: "61",
};

export type Callback = {
  id: string;
  item_id: string;
  /** Digits only, with the country code, no plus: "201001234567". */
  phone: string;
  lang: Lang;
  created_at: string;
  told_at: string | null;
  came_back_at: string | null;
};

/**
 * A phone number as wa.me wants it: digits with the country code, no plus. Accepts "+20 100 123 4567",
 * "0020…", and a local "0100 123 4567" when the shop's currency names one country. Null when it can't be a number.
 */
export function cleanPhone(raw: string, currency: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 32 || /[^\d\s+().-]/.test(text)) return null;
  if (text.indexOf("+") > 0 || (text.match(/\+/g) ?? []).length > 1) return null;
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else {
    const code = CALLING_CODES[currency];
    if (!code) return null;
    if (digits.startsWith("0")) digits = digits.slice(1);
    // Some people type their own country code without the plus: keep it once.
    if (!(digits.startsWith(code) && digits.length >= 11)) digits = code + digits;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

/** "+201 ··· 4567": enough for the owner to tell numbers apart on a screen others may see. */
export function maskPhone(phone: string): string {
  if (phone.length <= 7) return `+${phone}`;
  return `+${phone.slice(0, 3)} ··· ${phone.slice(-4)}`;
}

/** The message the owner sends, in the customer's language. Plain words, no link, no price. */
export function callbackMessage(lang: Lang, item: string, shop: string): string {
  if (lang === "ar") return `مرحبًا، ${item} متوفر الآن في ${shop}. كنت قد سألت عنه، فأحببنا أن نخبرك.`;
  return `Hello, ${item} is in stock now at ${shop}. You asked us for it, so we wanted to let you know.`;
}

/** A link that opens WhatsApp with the message ready; the owner presses send. Nothing is sent by this app. */
export function waLink(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

/** True once a number is older than CALLBACK_DAYS. */
export function isExpired(createdAt: string, now: Date): boolean {
  const at = Date.parse(createdAt);
  return !Number.isFinite(at) || now.getTime() - at >= CALLBACK_DAYS * DAY_MS;
}

export type CallbackSummary = { total: number; waiting: number; told: number; cameBack: number };

/** How many asked to hear, how many were told, and how many of those came back. */
export function summarize(callbacks: readonly Callback[]): CallbackSummary {
  let told = 0;
  let cameBack = 0;
  for (const callback of callbacks) {
    if (callback.told_at) told += 1;
    if (callback.came_back_at) cameBack += 1;
  }
  return { total: callbacks.length, waiting: callbacks.length - told, told, cameBack };
}

/** Each item's live callbacks, oldest first, expired ones left out. */
export function callbacksByItem(callbacks: readonly Callback[], now: Date): Map<string, Callback[]> {
  const byItem = new Map<string, Callback[]>();
  for (const callback of [...callbacks].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (isExpired(callback.created_at, now)) continue;
    const list = byItem.get(callback.item_id) ?? [];
    list.push(callback);
    byItem.set(callback.item_id, list);
  }
  return byItem;
}
