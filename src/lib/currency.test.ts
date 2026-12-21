import { test } from "node:test";
import assert from "node:assert/strict";
import { CURRENCIES, REGION_CURRENCY, ZONE_REGION, guessCurrency, guessCurrencyFrom } from "./currency.ts";

test("guessCurrency maps the locale's region, else USD", () => {
  assert.equal(guessCurrency("ar-EG"), "EGP");
  assert.equal(guessCurrency("en-GB"), "GBP");
  assert.equal(guessCurrency("es-MX"), "MXN");
  assert.equal(guessCurrency("es-ES"), "EUR");
  assert.equal(guessCurrency("ur-PK"), "PKR");
  assert.equal(guessCurrency("zh-Hant-TW"), "USD");
  assert.equal(guessCurrency("fr"), "USD");
  assert.equal(guessCurrency(""), "USD");
  assert.equal(guessCurrency("not a locale!!"), "USD");
});

test("every region currency is offered, and codes are unique three-letter codes", () => {
  const codes = CURRENCIES.map((c) => c.code);
  for (const code of Object.values(REGION_CURRENCY)) assert.ok(codes.includes(code), code);
  assert.equal(new Set(codes).size, codes.length);
  for (const code of codes) assert.match(code, /^[A-Z]{3}$/);
});

test("guessCurrencyFrom: time zone first, then each language in order, else USD marked as no guess", () => {
  // The headless capture's case: an English browser in Cairo.
  assert.deepEqual(guessCurrencyFrom(["en-US"], "Africa/Cairo"), { currency: "EGP", from: "zone" });
  assert.deepEqual(guessCurrencyFrom(["ar", "ar-EG", "en"], "UTC"), { currency: "EGP", from: "language" });
  assert.deepEqual(guessCurrencyFrom(["fr", "es-MX"], undefined), { currency: "MXN", from: "language" });
  assert.deepEqual(guessCurrencyFrom(["ar"], "Asia/Tokyo"), { currency: "USD", from: "none" });
  assert.deepEqual(guessCurrencyFrom(["not a locale!!"], ""), { currency: "USD", from: "none" });
  for (const region of Object.values(ZONE_REGION)) assert.ok(REGION_CURRENCY[region], region);
});
