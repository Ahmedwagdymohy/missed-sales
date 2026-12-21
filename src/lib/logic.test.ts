import { test } from "node:test";
import assert from "node:assert/strict";
import { keepArabicName, normalizeSaid } from "./normalize.ts";
import { findFuzzy, findKnownWord, similarity, withKnownWord, type MatchableItem } from "./match.ts";
import { buildWeekReport, matchedByLabel, matchedOf, profitRange, reportToCsv, roughly, supplierMessage, type ReportAsk, type ReportItem } from "./report.ts";

test("normalizeSaid folds case, punctuation and Arabic letter forms", () => {
  assert.equal(normalizeSaid("  Oatly!! "), "oatly");
  assert.equal(normalizeSaid("Gluten-free cake"), "gluten free cake");
  assert.equal(normalizeSaid("حَليبُ شوفان"), "حليب شوفان");
  assert.equal(normalizeSaid("مياة"), "مياه");
  assert.equal(normalizeSaid("أيس لاتيه"), "ايس لاتيه");
  assert.equal(normalizeSaid("٢ ماتشا"), "2 ماتشا");
});

const oat: MatchableItem = { id: "oat", name_en: "Oat milk latte", name_ar: "لاتيه بحليب الشوفان", known_words: ["oatly", "حليب شوفان"] };
const matcha: MatchableItem = { id: "matcha", name_en: "Iced matcha latte", name_ar: null, known_words: ["matcha"] };

test("findKnownWord matches any known spelling, in either language", () => {
  assert.equal(findKnownWord([oat, matcha], "OATLY")?.id, "oat");
  assert.equal(findKnownWord([oat, matcha], "حليبُ شوفان")?.id, "oat");
  assert.equal(findKnownWord([oat, matcha], "oat"), undefined);
});

test("findFuzzy catches typos but not different things", () => {
  assert.equal(findFuzzy([oat, matcha], "oatley")?.id, "oat");
  assert.equal(findFuzzy([oat, matcha], "macha")?.id, "matcha");
  assert.equal(findFuzzy([oat, matcha], "croissant"), undefined);
  assert.ok(similarity("matcha", "iced matcha latte") >= 0.9);
});

test("withKnownWord adds new spellings once", () => {
  assert.deepEqual(withKnownWord(["oatly"], "Oatly"), ["oatly"]);
  assert.deepEqual(withKnownWord(["oatly"], "oat milk"), ["oatly", "oat milk"]);
});

const items: ReportItem[] = [
  { id: "a", name_en: "Oat milk latte", name_ar: null, price: 145, price_source: "owner", known_words: [] },
  { id: "b", name_en: "Cable", name_ar: null, price: null, price_source: "none", known_words: [] },
  { id: "c", name_en: "Matcha", name_ar: "ماتشا", price: 165, price_source: "estimate", known_words: [] },
];

function ask(id: number, item_id: string, daysAgo: number, said = "x"): ReportAsk {
  const at = new Date(2026, 11, 11, 15, 0, 0).getTime() - daysAgo * 24 * 60 * 60 * 1000;
  return { id, item_id, said, via: "typed", visitor: null, created_at: new Date(at).toISOString() };
}

test("buildWeekReport totals are sums of the lines and days", () => {
  const now = new Date(2026, 11, 11, 18, 0, 0);
  const asks = [ask(1, "a", 0, "oatly"), ask(2, "a", 1, "oatly"), ask(3, "a", 2, "oat milk"), ask(4, "b", 3), ask(5, "c", 9), ask(6, "a", 8)];
  const report = buildWeekReport(items, asks, now);
  assert.equal(report.asks, 4);
  assert.equal(report.asksBefore, 2);
  assert.equal(report.lost, 435);
  assert.equal(report.lostBefore, 145 + 165);
  assert.equal(report.unpricedAsks, 1);
  assert.equal(report.days.reduce((sum, day) => sum + day.asks, 0), report.asks);
  assert.equal(report.days.reduce((sum, day) => sum + day.lost, 0), report.lost);
  assert.equal(report.lines.reduce((sum, line) => sum + (line.lost ?? 0), 0), report.lost);
  assert.deepEqual(report.lines[0].saidAs, ["oatly", "oat milk"]);
  assert.deepEqual(report.stockFirst.map((line) => line.item.id), ["a"]);
  assert.equal(report.days.at(-1)?.asks, 1);
});

test("supplierMessage lists what was asked for this week", () => {
  const report = buildWeekReport(items, [ask(1, "c", 0), ask(2, "c", 1)], new Date(2026, 11, 11, 18));
  assert.match(supplierMessage("Café Nour", report.lines), /Matcha \(ماتشا\): asked for 2 times this week/);
});

test("normalizeSaid keeps combining marks in scripts like Devanagari", () => {
  assert.equal(normalizeSaid("ओट मिल्क!"), "ओट मिल्क");
  assert.equal(normalizeSaid("पैरासिटामोल"), "पैरासिटामोल");
});

test("keepArabicName keeps Arabic names only where the shop works in Arabic", () => {
  assert.equal(keepArabicName("حليب شوفان", false), true);
  assert.equal(keepArabicName("oat milk", false), false);
  assert.equal(keepArabicName("oat milk", true), true);
});

test("each word keeps its count and how it was grouped", () => {
  const now = new Date(2026, 11, 11, 18, 0, 0);
  const rows: ReportAsk[] = [
    { ...ask(1, "a", 2, "oatly"), matched_by: "ai" },
    { ...ask(2, "a", 1, "oatly"), matched_by: "known" },
    { ...ask(3, "a", 1, "oat milk"), matched_by: "fuzzy" },
    ask(4, "a", 1, "حليب شوفان"),
  ];
  const line = buildWeekReport(items, rows, now).lines[0];
  assert.deepEqual(line.heard.map((h) => [h.said, h.count, h.how]), [["oatly", 2, "ai"], ["oat milk", 1, "fuzzy"], ["حليب شوفان", 1, null]]);
});

test("matchedOf prefers ai > fuzzy > new > known regardless of order", () => {
  assert.equal(matchedOf([{ ...ask(1, "a", 1), matched_by: "known" }, { ...ask(2, "a", 2), matched_by: "ai" }]), "ai");
  assert.equal(matchedOf([{ ...ask(1, "a", 1), matched_by: "new" }, { ...ask(2, "a", 2), matched_by: "fuzzy" }]), "fuzzy");
  assert.equal(matchedOf([{ ...ask(1, "a", 1), matched_by: "known" }, { ...ask(2, "a", 2), matched_by: "new" }]), "new");
  assert.equal(matchedOf([{ ...ask(1, "a", 1), matched_by: "known" }]), "known");
  assert.equal(matchedOf([ask(1, "a", 1)]), null);
});

test("supplierMessage localizes to Arabic when lang is ar", () => {
  const report = buildWeekReport(items, [ask(1, "c", 0), ask(2, "c", 1), ask(3, "a", 0)], new Date(2026, 11, 11, 18));
  const msg = supplierMessage("مقهى نور", report.lines, "ar");
  assert.match(msg, /^طلب توريد من مقهى نور/);
  assert.match(msg, /ماتشا \(Matcha\): طُلب مرتين هذا الأسبوع/);
  assert.match(msg, /Oat milk latte: طُلب مرة واحدة هذا الأسبوع/);
});


test("matchedByLabel returns localized EN and AR strings", () => {
  assert.equal(matchedByLabel("ai", "en"), "Grouped by Amazon Bedrock");
  assert.equal(matchedByLabel("known", "en"), "Matched remembered word (0 AI calls)");
  assert.equal(matchedByLabel("fuzzy", "en"), "Matched by close spelling");
  assert.equal(matchedByLabel("new", "en"), "New item added");
  assert.equal(matchedByLabel("ai", "ar"), "تم التجميع عبر Amazon Bedrock");
  assert.equal(matchedByLabel("known", "ar"), "تطابق مع كلمة محفوظة (0 استدعاءات للذكاء الاصطناعي)");
});

test("reportToCsv includes UTF-8 BOM, localized headers, and escapes formula injection and CSV delimiters", () => {
  const lines = [
    {
      item: { id: "1", name_en: '=SUM(A1:A2)', name_ar: 'شوفان "عضوي"', price: 45, price_source: "owner" as const, known_words: [] },
      asks: 3,
      asksBefore: 1,
      lost: 135,
      saidAs: ["+cmd", "-evil", "@sum", "\tindented", "\rreturn", "normal, word"],
      heard: [],
      asksEarlier: 1,
      weeklyAverage: 1,
      trend: "rising" as const,
      weeksCompared: 1,
      monthlyIfStocked: 581,
    },
    {
      item: { id: "2", name_en: "Almond milk", name_ar: null, price: null, price_source: "none" as const, known_words: [] },
      asks: 2,
      asksBefore: 0,
      lost: null,
      saidAs: ["almond"],
      heard: [],
      asksEarlier: 0,
      weeklyAverage: null,
      trend: null,
      weeksCompared: 0,
      monthlyIfStocked: null,
    },
  ];

  const enCsv = reportToCsv(lines, "EGP", "en");
  assert.ok(enCsv.startsWith("\uFEFF"));
  const enRows = enCsv.slice(1).split("\r\n");
  assert.equal(enRows.length, 3);
  assert.match(enRows[0], /^Item \(EN\),Item \(AR\),Asks this week,Asks last week,Unit price \(EGP\)/);
  assert.ok(enRows[1].startsWith("'=SUM(A1:A2),\"شوفان \"\"عضوي\"\"\",3,1,45,Owner,135,581,Rising,"));
  assert.ok(enRows[1].includes("\"'+cmd, -evil, @sum, \tindented, \rreturn, normal, word\""));
  assert.equal(enRows[2], "Almond milk,,2,0,,Unpriced,,,,almond");

  const arCsv = reportToCsv(lines, "SAR", "ar");
  assert.ok(arCsv.startsWith("\uFEFF"));
  const arRows = arCsv.slice(1).split("\r\n");
  assert.match(arRows[0], /^الصنف \(EN\),الصنف \(AR\),طلبات هذا الأسبوع/);
  assert.ok(arRows[1].includes(",المالك,135,581,في ازدياد,"));
  assert.ok(arRows[2].includes(",غير مسعّر,"));

  const injectionLine = [
    { ...lines[1], item: { ...lines[1].item, name_en: "+1+1" }, saidAs: ["-1+1"] },
    { ...lines[1], item: { ...lines[1].item, name_en: "@SUM(1)" }, saidAs: ["\tfoo"] },
    { ...lines[1], item: { ...lines[1].item, name_en: "\rbar" }, saidAs: [] },
  ];
  const injCsv = reportToCsv(injectionLine, "USD", "en");
  assert.ok(injCsv.includes("'+1+1"));
  assert.ok(injCsv.includes("'-1+1"));
  assert.ok(injCsv.includes("'@SUM(1)"));
  assert.ok(injCsv.includes("'\tfoo"));
  assert.ok(injCsv.includes("\"'\rbar\""));
});

test("roughly rounds an estimate to 10, 50 or 100 by size", () => {
  assert.equal(roughly(0), 0);
  assert.equal(roughly(87), 90);
  assert.equal(roughly(994), 990);
  assert.equal(roughly(1712.5), 1700);
  assert.equal(roughly(3425), 3450);
  assert.equal(roughly(12_345), 12_300);
  assert.equal(roughly(Number.NaN), 0);
});

test("profitRange spans the margin options below 100%, rounded", () => {
  assert.deepEqual(profitRange(6850, [0.25, 0.35, 0.5, 1]), { low: 1700, high: 3450, lowMargin: 0.25, highMargin: 0.5 });
  assert.equal(profitRange(0, [0.25, 0.5]), null);
  assert.equal(profitRange(500, [0.35, 1]), null);
});
