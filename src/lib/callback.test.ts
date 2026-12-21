import { test } from "node:test";
import assert from "node:assert/strict";
import { callbackMessage, callbacksByItem, cleanPhone, isExpired, maskPhone, summarize, waLink, type Callback } from "./callback.ts";

test("cleanPhone keeps international numbers and adds the shop's country code to local ones", () => {
  assert.equal(cleanPhone("+20 100 123 4567", "EGP"), "201001234567");
  assert.equal(cleanPhone("0020 100 123 4567", "USD"), "201001234567");
  assert.equal(cleanPhone("0100 123 4567", "EGP"), "201001234567");
  assert.equal(cleanPhone("100-123-4567", "EGP"), "201001234567");
  assert.equal(cleanPhone("201001234567", "EGP"), "201001234567");
  assert.equal(cleanPhone("(202) 555-0123", "USD"), "12025550123");
  assert.equal(cleanPhone("07700 900123", "GBP"), "447700900123");
});

test("cleanPhone refuses what can't be a number, and local numbers where the currency names no country", () => {
  assert.equal(cleanPhone("", "EGP"), null);
  assert.equal(cleanPhone("call me", "EGP"), null);
  assert.equal(cleanPhone("12345", "EGP"), null);
  assert.equal(cleanPhone("+1 2 3", "USD"), null);
  assert.equal(cleanPhone("20+100123", "EGP"), null);
  assert.equal(cleanPhone("+0100123456789", "EGP"), null);
  assert.equal(cleanPhone("0612345678", "EUR"), null);
  assert.equal(cleanPhone("+33 6 12 34 56 78", "EUR"), "33612345678");
  assert.equal(cleanPhone("1".repeat(40), "EGP"), null);
});

test("maskPhone shows the start and the last four digits only", () => {
  assert.equal(maskPhone("201001234567"), "+201 ··· 4567");
});

test("callbackMessage and waLink: a ready message in the customer's language, URL-encoded", () => {
  const en = callbackMessage("en", "Cold brew", "Café Nour");
  assert.match(en, /^Hello, Cold brew is in stock now at Café Nour\./);
  const ar = callbackMessage("ar", "كولد برو", "مقهى نور");
  assert.match(ar, /كولد برو متوفر الآن في مقهى نور/);
  const link = waLink("201001234567", ar);
  assert.ok(link.startsWith("https://wa.me/201001234567?text="));
  assert.equal(decodeURIComponent(link.split("text=")[1]), ar);
  assert.ok(!link.includes(" "));
});

const at = (days: number) => new Date(Date.UTC(2026, 11, 21) - days * 24 * 60 * 60 * 1000).toISOString();
const now = new Date(Date.UTC(2026, 11, 21));
const cb = (id: string, item: string, days: number, told = false, back = false): Callback => ({
  id, item_id: item, phone: "201000000101", lang: "en", created_at: at(days), told_at: told ? at(0) : null, came_back_at: back ? at(0) : null,
});

test("isExpired: 30 days after the number was given", () => {
  assert.equal(isExpired(at(29), now), false);
  assert.equal(isExpired(at(30), now), true);
  assert.equal(isExpired("not a date", now), true);
});

test("summarize counts told and came back; callbacksByItem drops expired ones and keeps the oldest first", () => {
  const list = [cb("a", "x", 3, true, true), cb("b", "x", 5, true), cb("c", "x", 1), cb("d", "y", 31), cb("e", "y", 2)];
  assert.deepEqual(summarize(list.slice(0, 3)), { total: 3, waiting: 1, told: 2, cameBack: 1 });
  const byItem = callbacksByItem(list, now);
  assert.deepEqual(byItem.get("x")?.map((c) => c.id), ["b", "a", "c"]);
  assert.deepEqual(byItem.get("y")?.map((c) => c.id), ["e"]);
});
