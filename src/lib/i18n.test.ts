import { test } from "node:test";
import assert from "node:assert/strict";
import { countOf, dateIn, dirOf, isLang, isolate, LANGS, parseAcceptLanguage, pickLang, type Forms } from "./i18n.ts";

test("pickLang: a saved choice wins over the browser", () => {
  assert.equal(pickLang("ar", ["en-US"]), "ar");
  assert.equal(pickLang("en", ["ar-EG"]), "en");
});

test("pickLang: an invalid saved value is ignored", () => {
  assert.equal(pickLang("fr", ["ar-SA"]), "ar");
  assert.equal(pickLang("", ["en-GB"]), "en");
  assert.equal(pickLang("AR", []), "en");
});

test("pickLang: the first browser language with base en or ar", () => {
  assert.equal(pickLang(null, ["ar-EG", "en-US"]), "ar");
  assert.equal(pickLang(null, ["fr-FR", "ar"]), "ar");
  assert.equal(pickLang(null, ["fr", "de"]), "en");
  assert.equal(pickLang(null, ["AR_ma"]), "ar");
});

test("pickLang: an empty list falls back to en", () => {
  assert.equal(pickLang(null, []), "en");
});

test("isLang and LANGS", () => {
  assert.equal(isLang("en"), true);
  assert.equal(isLang("ar"), true);
  assert.equal(isLang("ar-EG"), false);
  assert.equal(isLang(null), false);
  assert.deepEqual(LANGS.map((l) => l.code), ["en", "ar"]);
});

test("dirOf", () => {
  assert.equal(dirOf("en"), "ltr");
  assert.equal(dirOf("ar"), "rtl");
});

test("parseAcceptLanguage orders by q-value and drops q=0 and *", () => {
  assert.deepEqual(parseAcceptLanguage("fr-CH, fr;q=0.9, ar;q=0.95, *;q=0.5, de;q=0"), ["fr-CH", "ar", "fr"]);
  assert.deepEqual(parseAcceptLanguage("en-US,en;q=0.9"), ["en-US", "en"]);
  assert.deepEqual(parseAcceptLanguage(null), []);
  assert.deepEqual(parseAcceptLanguage(""), []);
  assert.equal(pickLang(null, parseAcceptLanguage("fr;q=0.9, ar-EG;q=0.8")), "ar");
});

test("isolate wraps text in LRI and PDI", () => {
  assert.equal(isolate("+3"), "⁦+3⁩");
});

const ASKS: Forms = {
  en: { one: "{n} ask", other: "{n} asks" },
  ar: { zero: "لا طلبات", one: "طلب واحد", two: "طلبان", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};

test("Arabic plural categories are what the forms assume", () => {
  const rules = new Intl.PluralRules("ar");
  const expected: [number, string][] = [[0, "zero"], [1, "one"], [2, "two"], [3, "few"], [11, "many"], [100, "other"]];
  for (const [n, category] of expected) assert.equal(rules.select(n), category, `n=${n}`);
});

test("countOf in Arabic picks the form for each category", () => {
  assert.equal(countOf("ar", 0, ASKS), "لا طلبات");
  assert.equal(countOf("ar", 1, ASKS), "طلب واحد");
  assert.equal(countOf("ar", 2, ASKS), "طلبان");
  assert.equal(countOf("ar", 3, ASKS), "3 طلبات");
  assert.equal(countOf("ar", 11, ASKS), "11 طلبًا");
  assert.equal(countOf("ar", 100, ASKS), "100 طلب");
  assert.equal(countOf("ar", 1200, ASKS), "1,200 طلب");
});

test("countOf in Arabic falls back to other when zero is missing", () => {
  const noZero: Forms = { en: ASKS.en, ar: { ...ASKS.ar, zero: undefined } };
  assert.equal(countOf("ar", 0, noZero), "0 طلب");
});

test("countOf in English", () => {
  assert.equal(countOf("en", 1, ASKS), "1 ask");
  assert.equal(countOf("en", 2, ASKS), "2 asks");
  assert.equal(countOf("en", 0, ASKS), "0 asks");
  assert.equal(countOf("en", 12345, ASKS), "12,345 asks");
});

test("dateIn keeps Latin digits in Arabic", () => {
  const date = new Date(2026, 11, 23);
  const day = dateIn("ar", date, { day: "numeric" });
  assert.match(day, /23/);
  assert.doesNotMatch(day, /[٠-٩۰-۹]/);
  assert.equal(dateIn("en", date, { day: "numeric" }), "23");
  assert.equal(dateIn("en", date, { weekday: "short" }), "Wed");
  assert.match(dateIn("ar", date, { weekday: "long" }), /[؀-ۿ]/);
});
