import { test } from "node:test";
import assert from "node:assert/strict";
import { CURRENCIES, REGION_CURRENCY, guessCurrency } from "./currency.ts";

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
