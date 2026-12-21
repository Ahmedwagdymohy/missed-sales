import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWeekReport, historyWeeks, monthlyProjection, supplierMessage, trendOf, type ReportAsk, type ReportItem } from "./report.ts";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 11, 11, 18, 0, 0);
/** This week is 5 Dec 00:00 to 12 Dec 00:00 local; daysAgo 0 to 6 fall in it. */
const weekStart = new Date(2026, 11, 5);

const items: ReportItem[] = [
  { id: "brew", name_en: "Cold brew", name_ar: null, price: 130, price_source: "owner", known_words: [] },
  { id: "oat", name_en: "Oat milk latte", name_ar: null, price: 145, price_source: "owner", known_words: [] },
  { id: "cable", name_en: "Cable", name_ar: null, price: null, price_source: "none", known_words: [] },
];

let nextId = 1;
function asks(item_id: string, daysAgo: number, count = 1): ReportAsk[] {
  const at = new Date(new Date(2026, 11, 11, 15, 0, 0).getTime() - daysAgo * DAY).toISOString();
  return Array.from({ length: count }, () => ({ id: nextId++, item_id, said: "x", via: "typed", visitor: null, created_at: at }));
}
const line = (report: ReturnType<typeof buildWeekReport>, id: string) => report.lines.find((entry) => entry.item.id === id);

test("historyWeeks counts 7-day blocks back from the start of this week, up to 4", () => {
  assert.equal(historyWeeks(null, weekStart), 0);
  assert.equal(historyWeeks(weekStart, weekStart), 0);
  assert.equal(historyWeeks(new Date(weekStart.getTime() + DAY), weekStart), 0);
  assert.equal(historyWeeks(new Date(weekStart.getTime() - 1), weekStart), 1);
  assert.equal(historyWeeks(new Date(weekStart.getTime() - 7 * DAY), weekStart), 1);
  assert.equal(historyWeeks(new Date(weekStart.getTime() - 10 * DAY), weekStart), 2);
  assert.equal(historyWeeks(new Date(weekStart.getTime() - 28 * DAY), weekStart), 4);
  assert.equal(historyWeeks(new Date(weekStart.getTime() - 90 * DAY), weekStart), 4);
});

test("trendOf: rising needs 3 asks and twice the earlier weekly average", () => {
  assert.equal(trendOf(4, 8, 4), "rising"); // average 2, exactly 2×
  assert.equal(trendOf(3, 8, 4), null); // 1.5×
  assert.equal(trendOf(2, 1, 4), null); // 8× the average but under the 3-ask floor
  assert.equal(trendOf(3, 1, 4), "rising");
  assert.equal(trendOf(9, 5, 1), null); // 1.8× of one earlier week
  assert.equal(trendOf(4, 1, 1), "rising");
});

test("trendOf: the average divides by the weeks of history, not always by 4", () => {
  assert.equal(trendOf(4, 4, 4), "rising"); // 4 asks over 4 weeks: average 1
  assert.equal(trendOf(4, 4, 2), "rising"); // over 2 weeks: average 2, exactly 2×
  assert.equal(trendOf(4, 4, 1), null); // over 1 week: average 4
});

test("trendOf: new means asked this week and never earlier, and is never also rising", () => {
  assert.equal(trendOf(1, 0, 4), "new");
  assert.equal(trendOf(12, 0, 2), "new");
  assert.equal(trendOf(0, 0, 4), null);
  assert.equal(trendOf(0, 6, 4), null);
});

test("trendOf: a shop with no history before this week gets no trends", () => {
  assert.equal(trendOf(5, 0, 0), null);
  assert.equal(trendOf(1, 0, 0), null);
});

test("monthlyProjection is asks per week × price × 4.3, to the cent", () => {
  assert.equal(monthlyProjection(4, 130), 2236);
  assert.equal(monthlyProjection(9, 165), 6385.5);
  assert.equal(monthlyProjection(3, 2.3), 29.67);
  assert.equal(monthlyProjection(0, 130), 0);
  assert.equal(monthlyProjection(4, 0), 0);
});

test("monthlyProjection gives nothing, not zero, without a price", () => {
  assert.equal(monthlyProjection(4, null), null);
  assert.equal(monthlyProjection(4, Number.NaN), null);
  assert.equal(monthlyProjection(-1, 130), null);
});

test("monthlyProjection with a margin gives profit; margins outside 0 to 1 are pulled in", () => {
  assert.equal(monthlyProjection(4, 130, 0.3), 670.8);
  assert.equal(monthlyProjection(4, 130, 1), 2236);
  assert.equal(monthlyProjection(4, 130, 0), 0);
  assert.equal(monthlyProjection(4, 130, 1.5), 2236);
  assert.equal(monthlyProjection(4, 130, -0.2), 0);
  assert.equal(monthlyProjection(4, 130, Number.NaN), 2236);
});

test("buildWeekReport marks rising and new items against the earlier weeks", () => {
  // Earlier weeks: brew 1 a week for 4 weeks; oat 6 a week. This week: brew 4, oat 7, cable 2 (first ever).
  const rows = [
    ...[8, 15, 22, 29].flatMap((daysAgo) => [...asks("brew", daysAgo), ...asks("oat", daysAgo, 6)]),
    ...asks("brew", 1, 4),
    ...asks("oat", 2, 7),
    ...asks("cable", 0, 2),
  ];
  const report = buildWeekReport(items, rows, now);
  assert.equal(report.historyWeeks, 4);
  assert.deepEqual([line(report, "brew")?.trend, line(report, "oat")?.trend, line(report, "cable")?.trend], ["rising", null, "new"]);
  assert.equal(line(report, "brew")?.asksEarlier, 4);
  assert.equal(line(report, "brew")?.weeklyAverage, 1);
  assert.equal(line(report, "oat")?.weeklyAverage, 6);
  assert.equal(line(report, "brew")?.weeksCompared, 4);
  assert.deepEqual(report.rising.map((entry) => entry.item.id), ["brew"]);
  assert.deepEqual(report.newItems.map((entry) => entry.item.id), ["cable"]);
  assert.equal(line(report, "brew")?.monthlyIfStocked, 2236);
  assert.equal(line(report, "cable")?.monthlyIfStocked, null);
  // The fields older callers read are unchanged.
  assert.equal(line(report, "brew")?.asks, 4);
  assert.equal(line(report, "brew")?.asksBefore, 1);
  assert.equal(line(report, "brew")?.lost, 520);
  assert.match(supplierMessage("Shop", report.lines), /Cold brew: asked for 4 times this week/);
});

test("buildWeekReport: this week is the 7 calendar days ending today; day 7 back is earlier", () => {
  const report = buildWeekReport(items, [...asks("brew", 6, 3), ...asks("brew", 7, 1)], now);
  assert.equal(line(report, "brew")?.asks, 3);
  assert.equal(line(report, "brew")?.asksEarlier, 1);
  assert.equal(report.historyWeeks, 1);
  assert.equal(line(report, "brew")?.trend, "rising"); // 3 against an average of 1 over 1 week
});

test("buildWeekReport: with one earlier week the average is that week alone", () => {
  const report = buildWeekReport(items, [...asks("brew", 8, 3), ...asks("brew", 1, 5), ...asks("oat", 9, 2), ...asks("oat", 1, 4)], now);
  assert.equal(report.historyWeeks, 1);
  assert.equal(line(report, "brew")?.weeklyAverage, 3);
  assert.equal(line(report, "brew")?.trend, null); // 5 < 2 × 3
  assert.equal(line(report, "oat")?.trend, "rising"); // 4 ≥ 2 × 2
});

test("buildWeekReport: a shop whose first asks are this week shows no trends", () => {
  const report = buildWeekReport(items, [...asks("brew", 0, 5), ...asks("cable", 3, 1)], now);
  assert.equal(report.historyWeeks, 0);
  assert.deepEqual(report.lines.map((entry) => entry.trend), [null, null]);
  assert.equal(line(report, "brew")?.weeklyAverage, null);
  assert.deepEqual([report.rising, report.newItems], [[], []]);
  assert.equal(line(report, "brew")?.monthlyIfStocked, 5 * 130 * 4.3);
});

test("buildWeekReport: asks older than the 4 earlier weeks prove history but don't enter the average", () => {
  const report = buildWeekReport(items, [...asks("brew", 34, 9), ...asks("brew", 40, 9), ...asks("brew", 1, 1)], now);
  assert.equal(report.historyWeeks, 4);
  assert.equal(line(report, "brew")?.asksEarlier, 9); // 34 days ago is inside the 28 days before 5 Dec; 40 is not
  assert.equal(line(report, "brew")?.trend, null);
  const longAgo = buildWeekReport(items, [...asks("brew", 40, 9), ...asks("brew", 1, 1)], now);
  assert.equal(line(longAgo, "brew")?.trend, "new"); // nothing in the 4 weeks before: new again
});

test("buildWeekReport: no trends when the asks were cut short by the row limit", () => {
  const rows = [...asks("brew", 8, 1), ...asks("brew", 1, 4), ...asks("cable", 0, 1)];
  const report = buildWeekReport(items, rows, now, { historyComplete: false });
  assert.equal(report.historyWeeks, 0);
  assert.deepEqual(report.lines.map((entry) => entry.trend), [null, null]);
});

test("supplierMessage includes custom quantities when provided, in English and Arabic", () => {
  const arItems: ReportItem[] = [
    { id: "brew", name_en: "Cold brew", name_ar: "قهوة باردة", price: 130, price_source: "owner", known_words: [] },
    { id: "oat", name_en: "Oat milk latte", name_ar: null, price: 145, price_source: "owner", known_words: [] },
  ];
  const report = buildWeekReport(arItems, [...asks("brew", 0, 4), ...asks("oat", 0, 1)], now);
  const enMsg = supplierMessage("Café Nour", report.lines, "en", { brew: 6, oat: 2 });
  assert.match(enMsg, /Cold brew \(قهوة باردة\): 6× \(asked for 4 times this week\)/);
  assert.match(enMsg, /Oat milk latte: 2× \(asked for 1 time this week\)/);
  const arMsg = supplierMessage("مقهى نور", report.lines, "ar", { brew: 6, oat: 1 });
  assert.match(arMsg, /قهوة باردة \(Cold brew\): 6× \(طُلب 4 مرات هذا الأسبوع\)/);
  assert.match(arMsg, /Oat milk latte: 1× \(طُلب مرة واحدة هذا الأسبوع\)/);
});
