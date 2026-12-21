// The owner's week in three plain sentences, written only from facts the report already shows.
import { money, plural } from "./format.ts";
import { countOf, isolate, type Forms, type Lang } from "./i18n.ts";
import type { WeekReport } from "./report.ts";

/** `nameAr`, when the item has an Arabic name, is used by the Arabic sentences only; the server never sees it. */
export type BriefingFacts = {
  currency: string;
  asks: number;
  lost: number;
  unpriced: number;
  stock: { name: string; nameAr?: string; asks: number; lost: number } | null;
  /** From the report's Rising list, else its New list: asks this week, asks in the `weeks` earlier weeks (0 when new). */
  rising: { name: string; nameAr?: string; asks: number; asksBefore: number; weeks: number } | null;
  quiet: { name: string; nameAr?: string; asksBefore: number } | null;
};

/** The Arabic name, cleaned, as an optional field: absent when the item has none. */
function arabicName(item: { name_ar: string | null }): { nameAr?: string } {
  const name = item.name_ar ? cleanName(item.name_ar) : "";
  return name ? { nameAr: name } : {};
}

export type Briefing = { stock: string; rising: string; quiet: string; source: "template" | "ai" };

export type BriefingKey = "stock" | "rising" | "quiet";

const KEYS: BriefingKey[] = ["stock", "rising", "quiet"];
const NAME_MAX = 60;
const NUMBER_MAX = 10_000_000;
const SENTENCE_MAX = 200;

/** The tokens Bedrock sees in place of item names, so a name can never steer the model. */
export const PLACEHOLDERS: Record<BriefingKey, string> = { stock: "{STOCK}", rising: "{RISING}", quiet: "{QUIET}" };

function cleanName(name: string): string {
  return name.trim().slice(0, NAME_MAX);
}

function count(value: number): string {
  return value.toLocaleString("en-US");
}

export function briefingFacts(report: WeekReport, currency: string): BriefingFacts {
  const top = report.stockFirst[0];
  const stock = top ? { name: cleanName(top.item.name_en), ...arabicName(top.item), asks: top.asks, lost: top.lost ?? 0 } : null;

  // Rising: the report's Rising list (biggest multiple first), else its New list (most asks first); the same badges
  // the stock list shows. The item to order first already has its own line, so it is named only if nothing else is.
  const pick = (list: WeekReport["rising"]) => list.find((line) => line !== top) ?? list[0];
  const climber = pick(report.rising) ?? pick(report.newItems);
  const rising: BriefingFacts["rising"] = climber
    ? { name: cleanName(climber.item.name_en), ...arabicName(climber.item), asks: climber.asks, asksBefore: climber.asksEarlier, weeks: climber.weeksCompared }
    : null;
  // Quiet: most asks last week, then earliest in report.lines.
  let quiet: BriefingFacts["quiet"] = null;
  for (const line of report.lines) {
    if (line.asks === 0 && line.asksBefore >= 2 && (!quiet || line.asksBefore > quiet.asksBefore)) {
      quiet = { name: cleanName(line.item.name_en), ...arabicName(line.item), asksBefore: line.asksBefore };
    }
  }

  return { currency, asks: report.asks, lost: report.lost, unpriced: report.unpricedAsks, stock, rising, quiet };
}

const REQUESTS_AR: Forms = {
  en: { one: "{n} request", other: "{n} requests" },
  ar: { zero: "لا طلبات", one: "طلب واحد", two: "طلبان", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};
const REQUESTS_GEN_AR: Forms = {
  en: REQUESTS_AR.en,
  ar: { zero: "صفر طلبات", one: "طلب واحد", two: "طلبين", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};

/** The name an Arabic sentence uses: the Arabic one when there is one, else the English one kept in its own direction. */
function nameInArabic(fact: { name: string; nameAr?: string }): string {
  return fact.nameAr ?? isolate(fact.name);
}

function templateBriefingAr(facts: BriefingFacts): Briefing {
  const { stock: top, rising: up, quiet: still } = facts;

  let stock: string;
  if (top) {
    const head = `اطلب ${nameInArabic(top)} أولًا: ${countOf("ar", top.asks, REQUESTS_AR)} من إجمالي ${countOf("ar", facts.asks, REQUESTS_GEN_AR)} هذا الأسبوع`;
    stock = top.lost > 0 ? `${head}، بخسارة تقارب ${isolate(`${facts.currency} ${money(top.lost)}`)}.` : `${head}.`;
  } else if (facts.unpriced > 0) {
    stock = `${countOf("ar", facts.unpriced, REQUESTS_AR)} هذا الأسبوع بلا سعر بعد. أضف الأسعار لمعرفة ما يجب طلبه أولًا.`;
  } else {
    stock = "لم يُردّ أي زبون هذا الأسبوع، لذا لا يوجد ما يلزم طلبه بعد.";
  }

  // The dual for two weeks, as the stock list says it.
  const before = (weeks: number) => (weeks === 1 ? "الأسبوع السابق" : weeks === 2 ? "الأسبوعين السابقين" : `الأسابيع الـ${count(weeks)} السابقة`);
  const rising = !up
    ? "لا يوجد صنف يرتفع طلبه بسرعة هذا الأسبوع."
    : up.asksBefore === 0
      ? `${nameInArabic(up)} صنف جديد: ${countOf("ar", up.asks, REQUESTS_AR)} هذا الأسبوع، ولم يُطلب في ${before(up.weeks)}.`
      : `${nameInArabic(up)} في ازدياد: ${countOf("ar", up.asks, REQUESTS_AR)} هذا الأسبوع، مقابل ${count(up.asksBefore)} في ${before(up.weeks)}.`;

  const quiet = still
    ? `لم يُردّ أحد طلب ${nameInArabic(still)} هذا الأسبوع، بعد ${countOf("ar", still.asksBefore, REQUESTS_GEN_AR)} في الأسبوع الماضي. إن كنت قد وفّرته، فقد نجح الأمر.`
    : "لم يتراجع الطلب هذا الأسبوع على أي صنف كثر طلبه الأسبوع الماضي.";

  return { stock, rising, quiet, source: "template" };
}

export function templateBriefing(facts: BriefingFacts, lang: Lang = "en"): Briefing {
  if (lang === "ar") return templateBriefingAr(facts);
  const { stock: top, rising: up, quiet: still } = facts;

  let stock: string;
  if (top) {
    const head = `Order ${top.name} first: ${plural(top.asks, "request")} of this week's ${count(facts.asks)}`;
    stock = top.lost > 0 ? `${head}, about ${facts.currency} ${money(top.lost)} lost.` : `${head}.`;
  } else if (facts.unpriced > 0) {
    const verb = facts.unpriced === 1 ? "has" : "have";
    stock = `${plural(facts.unpriced, "request")} this week ${verb} no price yet. Add prices to see what to order first.`;
  } else {
    stock = "No one was turned away this week, so there is nothing to order yet.";
  }

  const before = (weeks: number) => (weeks === 1 ? "the week before" : `the ${count(weeks)} weeks before`);
  const rising = !up
    ? "Nothing is climbing fast this week."
    : up.asksBefore === 0
      ? `${up.name} is new: ${plural(up.asks, "request")} this week, none in ${before(up.weeks)}.`
      : `${up.name} is rising: ${plural(up.asks, "request")} this week, against ${count(up.asksBefore)} in ${before(up.weeks)}.`;

  const quiet = still
    ? `No one was turned away for ${still.name} this week, after ${plural(still.asksBefore, "request")} last week. If you stocked it, that worked.`
    : "Nothing asked for often last week went quiet this week.";

  return { stock, rising, quiet, source: "template" };
}

/**
 * Whole-number parts of the digit runs, separators stripped: "EGP 1,485.50" gives ["1485"] and "1.5" gives ["1"].
 * A decimal part is a point followed by exactly one or two digits at the end of the run.
 */
export function numbersIn(text: string): string[] {
  return (text.match(/\d(?:[\d,.]*\d)?/g) ?? []).map((run) => run.replace(/\.\d{1,2}$/, "").replace(/\D/g, ""));
}

/** True when every digit run in the text is one of the allowed numbers, written plain or with money(). */
export function onlyKnownNumbers(text: string, allowed: number[]): boolean {
  const known = new Set<string>();
  for (const value of allowed) {
    if (!Number.isFinite(value)) continue;
    known.add(String(value).replace(/\D/g, ""));
    known.add(money(value).replace(/\D/g, ""));
  }
  // Digits outside 0-9 (Arabic-Indic, full-width) cannot be checked, so they are refused.
  if (/[^\P{Nd}0-9]/u.test(text)) return false;
  return numbersIn(text).every((run) => known.has(run));
}

/** The numbers each sentence may mention. */
export function allowedNumbers(facts: BriefingFacts): Record<BriefingKey, number[]> {
  const stock = facts.stock ? [facts.stock.asks, facts.stock.lost, facts.asks, facts.lost] : [facts.asks, facts.unpriced];
  const rising = facts.rising ? [facts.rising.asks, facts.rising.asksBefore, facts.rising.weeks] : [];
  const quiet = facts.quiet ? [facts.quiet.asksBefore] : [];
  return { stock, rising, quiet };
}

/** The facts as Bedrock sees them: names replaced by placeholders. */
export function placeholderFacts(facts: BriefingFacts): BriefingFacts {
  return {
    ...facts,
    stock: facts.stock ? { ...facts.stock, name: PLACEHOLDERS.stock } : null,
    rising: facts.rising ? { ...facts.rising, name: PLACEHOLDERS.rising } : null,
    quiet: facts.quiet ? { ...facts.quiet, name: PLACEHOLDERS.quiet } : null,
  };
}

/**
 * True when each sentence of a finished briefing (real names in place) uses only its allowed numbers.
 * Digits inside the item names are ignored, because the names come from the owner, not the model.
 */
export function briefingIsGrounded(briefing: Briefing, facts: BriefingFacts): boolean {
  const allowed = allowedNumbers(facts);
  // Each sentence names only its own item (parseBriefing enforces that), so only that name is taken out.
  return KEYS.every((key) => {
    const name = facts[key]?.name;
    const text = name ? briefing[key].split(name).join(" ") : briefing[key];
    return onlyKnownNumbers(text, allowed[key]);
  });
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= NUMBER_MAX;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function saneName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = cleanName(value);
  return name ? name : null;
}

/** Server-side check of facts sent by the browser. Null when anything is the wrong shape. */
export function sanitizeFacts(value: unknown): BriefingFacts | null {
  if (!isRecord(value)) return null;
  const { currency, asks, lost, unpriced } = value;
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return null;
  if (!isCount(asks) || !isCount(lost) || !isCount(unpriced)) return null;

  let stock: BriefingFacts["stock"] = null;
  if (value.stock !== null) {
    if (!isRecord(value.stock)) return null;
    const name = saneName(value.stock.name);
    if (!name || !isCount(value.stock.asks) || !isCount(value.stock.lost)) return null;
    stock = { name, asks: value.stock.asks, lost: value.stock.lost };
  }

  let rising: BriefingFacts["rising"] = null;
  if (value.rising !== null) {
    if (!isRecord(value.rising)) return null;
    const name = saneName(value.rising.name);
    const weeks = value.rising.weeks;
    if (!name || !isCount(value.rising.asks) || !isCount(value.rising.asksBefore)) return null;
    if (!isCount(weeks) || weeks < 1 || weeks > 4) return null;
    rising = { name, asks: value.rising.asks, asksBefore: value.rising.asksBefore, weeks };
  }

  let quiet: BriefingFacts["quiet"] = null;
  if (value.quiet !== null) {
    if (!isRecord(value.quiet)) return null;
    const name = saneName(value.quiet.name);
    if (!name || !isCount(value.quiet.asksBefore)) return null;
    quiet = { name, asksBefore: value.quiet.asksBefore };
  }

  return { currency, asks, lost, unpriced, stock, rising, quiet };
}

const NUMBER_WORDS =
  /\b(?:once|twice|thrice|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|dozens?|hundreds?|thousands?|millions?|half|double[ds]?|triple[ds]?|quadrupled?|percent|per cent)\b|%/i;
const LINKS = /http|www|@/i;

/**
 * Reads Bedrock's reply. Undefined unless every sentence is short, link-free, uses its own placeholder
 * exactly once (and no other), and mentions only its own numbers. Real names go in last.
 */
export function parseBriefing(text: string, facts: BriefingFacts): Briefing | undefined {
  const start = text.search(/\{\s*"/);
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
  if (!isRecord(value)) return undefined;

  const allowed = allowedNumbers(facts);
  const sentences = {} as Record<BriefingKey, string>;
  for (const key of KEYS) {
    const raw = value[key];
    if (typeof raw !== "string") return undefined;
    const sentence = raw.trim();
    if (!sentence || sentence.length > SENTENCE_MAX) return undefined;
    if (LINKS.test(sentence) || NUMBER_WORDS.test(sentence)) return undefined;
    for (const other of KEYS) {
      const uses = sentence.split(PLACEHOLDERS[other]).length - 1;
      const expected = other === key && facts[other] ? 1 : 0;
      if (uses !== expected) return undefined;
    }
    let rest = sentence;
    for (const other of KEYS) rest = rest.split(PLACEHOLDERS[other]).join(" ");
    if (/[{}]/.test(rest)) return undefined;
    if (!onlyKnownNumbers(rest, allowed[key])) return undefined;
    sentences[key] = sentence;
  }

  const named = (key: BriefingKey) => {
    const name = facts[key]?.name;
    return name ? sentences[key].split(PLACEHOLDERS[key]).join(name) : sentences[key];
  };
  return { stock: named("stock"), rising: named("rising"), quiet: named("quiet"), source: "ai" };
}
