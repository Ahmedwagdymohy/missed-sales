// The sample café's "tell me when it's back", kept in the visitor's own browser. No number typed by a visitor is
// ever stored: the counter adds an invented one, so the owner's week can show the visitor's own callback.
// Pure, so it runs under plain `node --test`.
import { isLang, type Lang } from "./i18n.ts";

export const DEMO_CALLBACKS_KEY = "missed-sales:demo-callbacks";
/** At most this many kept; the oldest go first. */
export const DEMO_CALLBACKS_MAX = 12;

export type DemoCallback = {
  /** The counter's key for the request it was given with. */
  key: string;
  /** The item the server grouped the request into; the owner's week finds it by this name. */
  name_en: string;
  /** Invented, from inventedPhone(). */
  phone: string;
  lang: Lang;
  at: string;
};

/** Invented Egyptian mobile numbers, +20 100 000 02xx: never a visitor's own. */
export function inventedPhone(n: number): string {
  return `201000000${200 + (Math.abs(Math.trunc(n)) % 100)}`;
}

function isEntry(value: unknown): value is DemoCallback {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.key === "string" && entry.key.length <= 64 &&
    typeof entry.name_en === "string" && entry.name_en.length <= 80 &&
    typeof entry.phone === "string" && /^2010000002\d\d$/.test(entry.phone) &&
    isLang(entry.lang) &&
    typeof entry.at === "string" && Number.isFinite(Date.parse(entry.at))
  );
}

/** The stored list, keeping only well-formed entries with invented numbers. */
export function readDemoCallbacks(raw: string | null): DemoCallback[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isEntry).slice(-DEMO_CALLBACKS_MAX) : [];
  } catch {
    return [];
  }
}

/** The list with one entry added (or replaced, for the same request), newest last. */
export function withDemoCallback(list: readonly DemoCallback[], entry: DemoCallback): DemoCallback[] {
  return [...list.filter((other) => other.key !== entry.key), entry].slice(-DEMO_CALLBACKS_MAX);
}
