// The owner's week, computed from the rows. Every total is a sum of the parts the screen shows.
import type { CurrencyCode } from "./currency.ts";
import { countOf, type Forms, type Lang } from "./i18n.ts";

export type ReportItem = {
  id: string;
  name_en: string;
  name_ar: string | null;
  price: number | null;
  price_source: "owner" | "estimate" | "none";
  known_words: string[];
  /** When the owner marked it stocked; null or missing when it isn't. */
  stocked_at?: string | null;
};

export type ReportAsk = {
  id: number;
  item_id: string;
  said: string;
  via: string;
  visitor: string | null;
  created_at: string;
  /** How the counter grouped it: a word heard before, the AI, a fuzzy match, or a new item. Seed rows have none. */
  matched_by?: string | null;
};

export type Matched = "known" | "ai" | "fuzzy" | "new";

export type Heard = { said: string; count: number; how: Matched | null };

export type ItemLine = {
  item: ReportItem;
  asks: number;
  asksBefore: number;
  /** Asks × price, in whole currency units; null when the item has no price. */
  lost: number | null;
  /** The distinct ways customers said it this week, most frequent first. */
  saidAs: string[];
  /** The same words with their counts and how each was grouped, most frequent first. */
  heard: Heard[];
  /** Asks in the 28 days before this week (the up-to-4 earlier weeks). */
  asksEarlier: number;
  /** asksEarlier ÷ the report's historyWeeks; null when the shop has no asks before this week. */
  weeklyAverage: number | null;
  /** "rising", "new" or null. Never both; see trendOf. */
  trend: Trend;
  /** Earlier weeks (0 to 4) the average and trend are measured over; the same on every line. */
  weeksCompared: number;
  /** Estimated revenue a month if stocked (see monthlyProjection); null when the item has no price. */
  monthlyIfStocked: number | null;
};

export type Trend = "rising" | "new" | null;

export type DayBar = { day: string; label: string; asks: number; lost: number };

export type WeekReport = {
  from: Date;
  to: Date;
  asks: number;
  asksBefore: number;
  lost: number;
  lostBefore: number;
  unpricedAsks: number;
  lines: ItemLine[];
  stockFirst: ItemLine[];
  /** Earlier weeks (0 to 4) the shop has asks for; 0 means no history, so no item gets a trend. */
  historyWeeks: number;
  /** Lines with trend "rising", biggest multiple of their average first. */
  rising: ItemLine[];
  /** Lines with trend "new", most asks first. */
  newItems: ItemLine[];
  days: DayBar[];
  daysBefore: DayBar[];
  recent: (ReportAsk & { item: ReportItem | undefined })[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Weeks in a month, on average: asks per week × 4.3 = asks per month. */
export const WEEKS_PER_MONTH = 4.3;
/** How many weeks before this week the trend looks at. */
export const HISTORY_WEEKS = 4;
/** An item needs this many asks this week to count as rising. */
export const RISING_MIN_ASKS = 3;
/** ...and this many times its earlier weekly average. */
export const RISING_FACTOR = 2;

/**
 * Whole earlier weeks the shop has history for, 0 to 4. Weeks are 7-day blocks counted back from the
 * start of this week; a block counts once the shop's earliest ask falls in it or before it, so a shop
 * whose first ask was 10 days before this week has 2. With no ask before this week the answer is 0.
 */
export function historyWeeks(earliestAskBefore: Date | null, weekStart: Date): number {
  if (!earliestAskBefore || earliestAskBefore >= weekStart) return 0;
  const weeks = Math.ceil((weekStart.getTime() - earliestAskBefore.getTime()) / (7 * DAY_MS));
  return Math.min(HISTORY_WEEKS, Math.max(1, weeks));
}

/**
 * Rising or new, for one item.
 * - "This week" is the report's 7 calendar days ending today; "earlier" is the 28 days before them.
 * - The average is earlier asks ÷ the weeks the shop has history for (1 to 4), not always ÷ 4, so a
 *   shop that opened two weeks ago is not flattered by empty weeks.
 * - No history before this week (weeks = 0): no trend at all. Everything would be "new", which says nothing.
 * - New: asked for this week and never in the earlier weeks.
 * - Rising: at least 3 asks this week, asked for earlier, and this week ≥ 2 × the earlier weekly average.
 * - Never both: new needs zero earlier asks, rising needs at least one.
 */
export function trendOf(asksThisWeek: number, asksEarlier: number, weeks: number): Trend {
  if (weeks < 1 || asksThisWeek < 1) return null;
  if (asksEarlier === 0) return "new";
  if (asksThisWeek < RISING_MIN_ASKS) return null;
  return asksThisWeek >= RISING_FACTOR * (asksEarlier / weeks) ? "rising" : null;
}

/**
 * What an item would have earned in a month if it had been in stock: asks per week × price × 4.3,
 * to the cent. An estimate: it assumes every ask would have been a sale and the week repeats.
 * With a margin (0 to 1, the share of the price kept as profit) the answer is profit, not revenue;
 * a margin outside 0 to 1 is pulled to the nearest end. No price means no projection (null), never 0.
 */
export function monthlyProjection(asksPerWeek: number, price: number | null, margin?: number): number | null {
  if (price === null || !Number.isFinite(price) || !Number.isFinite(asksPerWeek) || asksPerWeek < 0) return null;
  const share = margin === undefined || Number.isNaN(margin) ? 1 : Math.min(1, Math.max(0, margin));
  return Math.round(asksPerWeek * price * WEEKS_PER_MONTH * share * 100) / 100;
}

export type ReportOptions = {
  /** False when the asks were cut short (the query hit its row limit), so averages can't be trusted: no trends. */
  historyComplete?: boolean;
};

/**
 * Seven calendar days ending today (local time), and the seven before them. Trends also use the
 * 28 days before this week, when the caller loads them; with fewer loaded they use what there is.
 */
export function buildWeekReport(items: ReportItem[], asks: ReportAsk[], now = new Date(), options: ReportOptions = {}): WeekReport {
  const to = new Date(startOfDay(now).getTime() + DAY_MS);
  const from = new Date(to.getTime() - 7 * DAY_MS);
  const before = new Date(from.getTime() - 7 * DAY_MS);
  const earliest = new Date(from.getTime() - HISTORY_WEEKS * 7 * DAY_MS);
  const byId = new Map(items.map((item) => [item.id, item]));

  const thisWeek = asks.filter((ask) => {
    const at = new Date(ask.created_at);
    return at >= from && at < to;
  });
  const lastWeek = asks.filter((ask) => {
    const at = new Date(ask.created_at);
    return at >= before && at < from;
  });

  let firstAsk: Date | null = null;
  const earlierById = new Map<string, number>();
  for (const ask of asks) {
    const at = new Date(ask.created_at);
    if (at >= from) continue;
    if (!firstAsk || at < firstAsk) firstAsk = at;
    if (at >= earliest) earlierById.set(ask.item_id, (earlierById.get(ask.item_id) ?? 0) + 1);
  }
  const weeks = options.historyComplete === false ? 0 : historyWeeks(firstAsk, from);

  const priceOf = (itemId: string) => byId.get(itemId)?.price ?? null;

  const lines: ItemLine[] = items
    .map((item) => {
      const mine = thisWeek.filter((ask) => ask.item_id === item.id);
      const counts = new Map<string, number>();
      for (const ask of mine) counts.set(ask.said, (counts.get(ask.said) ?? 0) + 1);
      const asksEarlier = earlierById.get(item.id) ?? 0;
      const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      const saidAs = sorted.map(([said]) => said);
      const heard = sorted.map(([said, count]) => ({ said, count, how: matchedOf(mine.filter((ask) => ask.said === said)) }));
      return {
        item,
        asks: mine.length,
        asksBefore: lastWeek.filter((ask) => ask.item_id === item.id).length,
        lost: item.price === null ? null : Math.round(mine.length * item.price),
        saidAs,
        heard,
        asksEarlier,
        weeklyAverage: weeks > 0 ? asksEarlier / weeks : null,
        trend: trendOf(mine.length, asksEarlier, weeks),
        weeksCompared: weeks,
        monthlyIfStocked: monthlyProjection(mine.length, item.price),
      };
    })
    .filter((line) => line.asks > 0 || line.asksBefore > 0)
    .sort((a, b) => (b.lost ?? -1) - (a.lost ?? -1) || b.asks - a.asks);

  const lost = lines.reduce((sum, line) => sum + (line.lost ?? 0), 0);
  const lostBefore = lastWeek.reduce((sum, ask) => sum + Math.round(priceOf(ask.item_id) ?? 0), 0);

  const dayBars = (start: Date, list: ReportAsk[]): DayBar[] =>
    Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start.getTime() + index * DAY_MS);
      const key = dayKey(day);
      const onDay = list.filter((ask) => dayKey(new Date(ask.created_at)) === key);
      return {
        day: key,
        label: day.toLocaleDateString("en-GB", { weekday: "short" }),
        asks: onDay.length,
        lost: onDay.reduce((sum, ask) => sum + Math.round(priceOf(ask.item_id) ?? 0), 0),
      };
    });

  const recent = [...thisWeek]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8)
    .map((ask) => ({ ...ask, item: byId.get(ask.item_id) }));

  return {
    from,
    to,
    asks: thisWeek.length,
    asksBefore: lastWeek.length,
    lost,
    lostBefore,
    unpricedAsks: lines.filter((line) => line.lost === null).reduce((sum, line) => sum + line.asks, 0),
    lines,
    stockFirst: lines.filter((line) => line.asks > 0 && line.lost !== null).slice(0, 3),
    historyWeeks: weeks,
    rising: lines
      .filter((line) => line.trend === "rising")
      .sort((a, b) => b.asks / (b.weeklyAverage ?? 1) - a.asks / (a.weeklyAverage ?? 1) || b.asks - a.asks),
    newItems: lines.filter((line) => line.trend === "new").sort((a, b) => b.asks - a.asks),
    days: dayBars(from, thisWeek),
    daysBefore: dayBars(before, lastWeek),
    recent,
  };
}

const TIMES_AR: Forms = {
  en: { one: "{n} time", other: "{n} times" },
  ar: { one: "مرة واحدة", two: "مرتين", few: "{n} مرات", many: "{n} مرة", other: "{n} مرة" },
};

/** The message an owner sends their supplier, in the order to stock. Optional quantities override per-item order counts. */
export function supplierMessage(
  shopName: string,
  lines: ItemLine[],
  lang: Lang = "en",
  quantities?: Record<string, number>,
): string {
  const active = lines.filter((line) => line.asks > 0);
  const wanted = quantities ? active : active.slice(0, 8);
  if (lang === "ar") {
    const rows = wanted.map((line) => {
      const label = line.item.name_ar ? `${line.item.name_ar} (${line.item.name_en})` : line.item.name_en;
      const qty = quantities?.[line.item.id];
      if (qty !== undefined) {
        const cleanQty = Math.max(1, Math.round(qty));
        return `- ${label}: ${cleanQty}× (طُلب ${countOf("ar", line.asks, TIMES_AR)} هذا الأسبوع)`;
      }
      return `- ${label}: طُلب ${countOf("ar", line.asks, TIMES_AR)} هذا الأسبوع`;
    });
    return [`طلب توريد من ${shopName}`, "طلب الزبائن هذه الأصناف ولم تكن متوفرة:", ...rows].join("\n");
  }
  const rows = wanted.map((line) => {
    const arabic = line.item.name_ar ? ` (${line.item.name_ar})` : "";
    const qty = quantities?.[line.item.id];
    if (qty !== undefined) {
      const cleanQty = Math.max(1, Math.round(qty));
      return `- ${line.item.name_en}${arabic}: ${cleanQty}× (asked for ${line.asks} ${line.asks === 1 ? "time" : "times"} this week)`;
    }
    return `- ${line.item.name_en}${arabic}: asked for ${line.asks} ${line.asks === 1 ? "time" : "times"} this week`;
  });
  return [`Order request from ${shopName}`, "Customers asked for these and we had none:", ...rows].join("\n");
}

const MATCH_PRIORITY: readonly Matched[] = ["ai", "fuzzy", "new", "known"];

/** How a word was grouped: prefers "ai" > "fuzzy" > "new" > "known" across requests, or null when the rows carry none (the sample café). */
export function matchedOf(rows: ReportAsk[]): Matched | null {
  for (const method of MATCH_PRIORITY) {
    if (rows.some((row) => row.matched_by === method)) return method;
  }
  return null;
}


export const MATCHED_BY_LABELS: Record<Lang, Record<Matched, string>> = {
  en: {
    ai: "Grouped by Amazon Bedrock",
    known: "Matched remembered word (0 AI calls)",
    fuzzy: "Matched by close spelling",
    new: "New item added",
  },
  ar: {
    ai: "تم التجميع عبر Amazon Bedrock",
    known: "تطابق مع كلمة محفوظة (0 استدعاءات للذكاء الاصطناعي)",
    fuzzy: "تطابق بتقارب التهجئة",
    new: "تمت إضافة صنف جديد",
  },
};

/** Clean, honest label for how a request was matched, in English or Arabic. */
export function matchedByLabel(matchedBy: Matched, lang: Lang = "en"): string {
  return MATCHED_BY_LABELS[lang][matchedBy];
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let raw = String(value);
  if (FORMULA_PREFIX.test(raw)) raw = `'${raw}`;
  if (/[",\n\r]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}

const CSV_HEADERS: Record<Lang, (currency: CurrencyCode) => string[]> = {
  en: (c) => [
    "Item (EN)",
    "Item (AR)",
    "Asks this week",
    "Asks last week",
    `Unit price (${c})`,
    "Price source",
    `Lost this week (${c})`,
    `Monthly if stocked (${c})`,
    "Trend",
    "Words customers used",
  ],
  ar: (c) => [
    "الصنف (EN)",
    "الصنف (AR)",
    "طلبات هذا الأسبوع",
    "طلبات الأسبوع السابق",
    `سعر الوحدة (${c})`,
    "مصدر السعر",
    `الخسارة هذا الأسبوع (${c})`,
    `التقدير الشهري لو توفّر (${c})`,
    "الاتجاه",
    "الكلمات التي استخدمها الزبائن",
  ],
};

const PRICE_SOURCE_LABEL: Record<Lang, Record<ReportItem["price_source"], string>> = {
  en: { owner: "Owner", estimate: "Estimate", none: "Unpriced" },
  ar: { owner: "المالك", estimate: "تقديري", none: "غير مسعّر" },
};

const TREND_LABEL: Record<Lang, Record<Exclude<Trend, null>, string>> = {
  en: { rising: "Rising", new: "New" },
  ar: { rising: "في ازدياد", new: "جديد" },
};

/** Pure CSV export of weekly item lines with UTF-8 BOM for Excel Arabic compatibility and formula-injection escaping. */
export function reportToCsv(lines: ItemLine[], currency: CurrencyCode, lang: Lang): string {
  const header = CSV_HEADERS[lang](currency).map(csvCell).join(",");
  const rows = lines.map((line) =>
    [
      line.item.name_en,
      line.item.name_ar ?? "",
      line.asks,
      line.asksBefore,
      line.item.price,
      PRICE_SOURCE_LABEL[lang][line.item.price_source],
      line.lost,
      line.monthlyIfStocked,
      line.trend ? TREND_LABEL[lang][line.trend] : "",
      line.saidAs.join(", "),
    ]
      .map(csvCell)
      .join(",")
  );
  return "\uFEFF" + [header, ...rows].join("\r\n");
}

/**
 * A figure rounded to what an estimate deserves: to 10 under 1,000, to 50 under 10,000, else to 100.
 * "About EGP 1,700", not "EGP 1,712.50".
 */
export function roughly(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  const step = Math.abs(amount) < 1000 ? 10 : Math.abs(amount) < 10_000 ? 50 : 100;
  return Math.round(amount / step) * step;
}

export type ProfitRange = { low: number; high: number; lowMargin: number; highMargin: number };

/**
 * The week's lost sales as lost profit, low to high, across the margin options on screen (100%, which is
 * revenue, is left out). Rounded with roughly(): a range, not false precision. Null with nothing lost, or
 * fewer than two margins to span.
 */
export function profitRange(lost: number, margins: readonly number[]): ProfitRange | null {
  const shares = margins.filter((margin) => Number.isFinite(margin) && margin > 0 && margin < 1);
  if (!(lost > 0) || shares.length < 2) return null;
  const lowMargin = Math.min(...shares);
  const highMargin = Math.max(...shares);
  return { low: roughly(lost * lowMargin), high: roughly(lost * highMargin), lowMargin, highMargin };
}
