import { test } from "node:test";
import assert from "node:assert/strict";
import { countStart, heroWeek, heroWords } from "./hero-week.ts";
import { buildWeekReport, type ReportAsk, type ReportItem } from "./report.ts";

const now = new Date(2026, 11, 21, 12);
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

test("heroWords prefers the curated words the item knows, in English, Arabic and Franco-Arabic order", () => {
  const known = ["oat milk", "oatly", "حليب شوفان", "oat latte", "halib shofan"];
  assert.deepEqual(heroWords(known, ["oat milk", "oatly"]), ["oat latte", "حليب شوفان", "halib shofan"]);
});

test("heroWords mixes scripts when it has them, and never repeats a word", () => {
  assert.deepEqual(heroWords(["almond croissant", "croissant amande", "كرواسون لوز"], ["almond croissant", "Almond Croissant"]), [
    "almond croissant",
    "croissant amande",
    "كرواسون لوز",
  ]);
  assert.deepEqual(heroWords(["a b", "c d", "e f", "كلمة"], ["a b"]).length, 3);
  assert.ok(heroWords(["a b", "c d", "e f", "كلمة"], ["a b"]).includes("كلمة"));
  assert.deepEqual(heroWords([], []), []);
});

test("heroWeek keeps the report's totals and its most costly items, in order", () => {
  const items: ReportItem[] = [
    { id: "a", name_en: "Oat milk latte", name_ar: null, price: 145, price_source: "owner", known_words: ["oat latte", "حليب شوفان"] },
    { id: "b", name_en: "Cold brew", name_ar: null, price: 130, price_source: "owner", known_words: [] },
    { id: "c", name_en: "Charger", name_ar: null, price: null, price_source: "none", known_words: [] },
    { id: "d", name_en: "Nothing this week", name_ar: null, price: 10, price_source: "owner", known_words: [] },
  ];
  const asks: ReportAsk[] = [
    ...Array.from({ length: 3 }, (_, i) => ({ id: i, item_id: "a", said: "oat latte", via: "typed", visitor: null, created_at: hoursAgo(5 + i) })),
    { id: 10, item_id: "b", said: "cold brew", via: "typed", visitor: null, created_at: hoursAgo(3) },
    { id: 11, item_id: "c", said: "charger", via: "typed", visitor: null, created_at: hoursAgo(3) },
    { id: 12, item_id: "d", said: "x", via: "typed", visitor: null, created_at: hoursAgo(24 * 9) },
  ];
  const week = heroWeek(buildWeekReport(items, asks, now), 4);
  assert.equal(week.asks, 5);
  assert.equal(week.lost, 3 * 145 + 130);
  assert.deepEqual(week.rows.map((row) => row.id), ["a", "b", "c"]);
  assert.equal(week.rows[2].lost, null);
  assert.deepEqual(week.words, ["oat latte", "حليب شوفان"]);
});

test("the count-up starts 10% below the real figure", () => {
  assert.equal(countStart(6280), 5652);
  assert.equal(countStart(0), 0);
});
