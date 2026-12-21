// The interface languages. Pure, no DOM, no "@/" imports: it runs under plain `node --test`.

export type Lang = "en" | "ar";

export const LANGS: readonly { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ar", label: "العربية" },
];

export const LANG_STORAGE_KEY = "missed-sales:lang";
export const LANG_COOKIE = "missed-sales-lang";
export const LANG_EVENT = "missed-sales:lang";

export function isLang(value: unknown): value is Lang {
  return value === "en" || value === "ar";
}

/** The saved choice wins; else the first browser language whose base is en or ar; else "en". */
export function pickLang(saved: string | null, preferred: readonly string[]): Lang {
  if (isLang(saved)) return saved;
  for (const tag of preferred) {
    const base = tag.trim().toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return "en";
}

export function dirOf(lang: Lang): "ltr" | "rtl" {
  return lang === "ar" ? "rtl" : "ltr";
}

/** An Accept-Language header as language tags, highest q-value first. */
export function parseAcceptLanguage(header: string | null): string[] {
  if (!header) return [];
  const entries: { tag: string; q: number; at: number }[] = [];
  header.split(",").forEach((part, at) => {
    const [rawTag, ...params] = part.split(";");
    const tag = rawTag.trim();
    if (!tag || tag === "*") return;
    let q = 1;
    for (const param of params) {
      const [key, value] = param.split("=").map((s) => s.trim());
      if (key === "q") {
        const parsed = Number(value);
        q = Number.isFinite(parsed) ? parsed : 0;
      }
    }
    if (q > 0) entries.push({ tag, q, at });
  });
  return entries.sort((a, b) => b.q - a.q || a.at - b.at).map((e) => e.tag);
}

/** Wraps text in LRI…PDI so a signed figure keeps its order inside right-to-left text. */
export function isolate(text: string): string {
  return `⁦${text}⁩`;
}

/** Count words with Intl.PluralRules (Arabic has zero/one/two/few/many/other). Numbers stay Western digits. */
export type Forms = {
  en: { one: string; other: string };
  ar: { zero?: string; one: string; two: string; few: string; many: string; other: string };
};

const NUMBER = new Intl.NumberFormat("en-US");
const PLURALS: Record<Lang, Intl.PluralRules> = { en: new Intl.PluralRules("en"), ar: new Intl.PluralRules("ar") };

/** "{n}" in a form is replaced by the number formatted with en-US grouping. A missing Arabic `zero` uses `other`. */
export function countOf(lang: Lang, n: number, forms: Forms): string {
  const category = PLURALS[lang].select(n);
  let form: string;
  if (lang === "en") {
    form = category === "one" ? forms.en.one : forms.en.other;
  } else {
    const ar = forms.ar;
    switch (category) {
      case "zero": form = ar.zero ?? ar.other; break;
      case "one": form = ar.one; break;
      case "two": form = ar.two; break;
      case "few": form = ar.few; break;
      case "many": form = ar.many; break;
      default: form = ar.other;
    }
  }
  return form.split("{n}").join(NUMBER.format(n));
}

const DATE_LOCALE: Record<Lang, string> = { en: "en-GB", ar: "ar-EG-u-nu-latn" };

/** A date or weekday in the chosen language, always with Latin digits. */
export function dateIn(lang: Lang, date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(DATE_LOCALE[lang], { ...options, numberingSystem: "latn" }).format(date);
}
