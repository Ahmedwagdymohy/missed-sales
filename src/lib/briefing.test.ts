import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWeekReport, type ReportAsk, type ReportItem } from "./report.ts";
import {
  allowedNumbers,
  briefingFacts,
  briefingIsGrounded,
  numbersIn,
  onlyKnownNumbers,
  parseBriefing,
  placeholderFacts,
  sanitizeFacts,
  templateBriefing,
  type BriefingFacts,
} from "./briefing.ts";

const NOW = new Date(2026, 5, 15, 12);
const THIS_WEEK = new Date(2026, 5, 14, 10).toISOString();
const LAST_WEEK = new Date(2026, 5, 6, 10).toISOString();

function item(id: string, price: number | null): ReportItem {
  return { id, name_en: id, name_ar: null, price, price_source: price === null ? "none" : "owner", known_words: [] };
}

let nextId = 1;
function asks(itemId: string, thisWeek: number, lastWeek: number): ReportAsk[] {
  const make = (at: string): ReportAsk => ({ id: nextId++, item_id: itemId, said: itemId, via: "typed", visitor: null, created_at: at });
  return [...Array.from({ length: thisWeek }, () => make(THIS_WEEK)), ...Array.from({ length: lastWeek }, () => make(LAST_WEEK))];
}

function factsFor(items: ReportItem[], rows: ReportAsk[], currency = "EGP"): BriefingFacts {
  return briefingFacts(buildWeekReport(items, rows, NOW), currency);
}

const FULL: BriefingFacts = {
  currency: "EGP",
  asks: 12,
  lost: 1600,
  unpriced: 2,
  stock: { name: "Rice 5kg", asks: 5, lost: 1485 },
  rising: { name: "Oat milk", asks: 4, asksBefore: 1, weeks: 1 },
  quiet: { name: "Tahini", asksBefore: 3 },
};

test("briefingFacts picks the stock line, the biggest riser and the quietest line", () => {
  const items = [item("Rice", 297), item("Oats", 10), item("Tahini", 50), item("Salt", null)];
  const rows = [...asks("Rice", 5, 5), ...asks("Oats", 4, 1), ...asks("Tahini", 0, 3), ...asks("Salt", 2, 0)];
  const facts = factsFor(items, rows);
  assert.deepEqual(facts, {
    currency: "EGP",
    asks: 11,
    lost: 1525,
    unpriced: 2,
    stock: { name: "Rice", asks: 5, lost: 1485 },
    rising: { name: "Oats", asks: 4, asksBefore: 1, weeks: 1 },
    quiet: { name: "Tahini", asksBefore: 3 },
  });
});

test("rising comes from the report's Rising list first, then its New list", () => {
  // D is the item to order first; C is rising (6 against 3); A is new; B is neither (5 against 3).
  const items = [item("A", 1), item("B", 1), item("C", 1), item("D", 100)];
  const base = [...asks("A", 2, 0), ...asks("B", 5, 3), ...asks("D", 20, 20)];
  const facts = factsFor(items, [...base, ...asks("C", 6, 3)]);
  assert.equal(facts.stock?.name, "D");
  assert.deepEqual(facts.rising, { name: "C", asks: 6, asksBefore: 3, weeks: 1 });
  const newOnly = factsFor(items, base);
  assert.deepEqual(newOnly.rising, { name: "A", asks: 2, asksBefore: 0, weeks: 1 });
  assert.equal(templateBriefing(newOnly).rising, "A is new: 2 requests this week, none in the week before.");
});

test("with no earlier weeks there is no trend, so nothing is rising", () => {
  const items = [item("A", 1)];
  assert.equal(factsFor(items, asks("A", 9, 0)).rising, null);
});

test("quiet needs no asks this week and at least 2 last week, ties to the earlier line", () => {
  const items = [item("A", 1), item("B", 1), item("C", 1)];
  assert.equal(factsFor(items, [...asks("A", 0, 1), ...asks("B", 1, 4)]).quiet, null);
  assert.deepEqual(factsFor(items, [...asks("A", 0, 2), ...asks("B", 0, 4)]).quiet, { name: "B", asksBefore: 4 });
  const tie = factsFor(items, [...asks("C", 0, 3), ...asks("A", 0, 3)]);
  const report = buildWeekReport(items, [...asks("C", 0, 3), ...asks("A", 0, 3)], NOW);
  assert.equal(tie.quiet?.name, report.lines[0].item.name_en);
});

test("briefingFacts trims long names to 60 characters", () => {
  const long = { ...item("x", 2), name_en: `  ${"y".repeat(80)}  ` };
  assert.equal(factsFor([long], asks("x", 1, 0)).stock?.name, "y".repeat(60));
});

test("template: stock with money, thousands separators and plural", () => {
  const brief = templateBriefing(FULL);
  assert.equal(brief.source, "template");
  assert.equal(brief.stock, "Order Rice 5kg first: 5 requests of this week's 12, about EGP 1,485 lost.");
  assert.equal(
    templateBriefing({ ...FULL, stock: { name: "Tea", asks: 1, lost: 0 } }).stock,
    "Order Tea first: 1 request of this week's 12.",
  );
});

test("template: no stock line, with and without unpriced asks", () => {
  assert.equal(
    templateBriefing({ ...FULL, stock: null }).stock,
    "2 requests this week have no price yet. Add prices to see what to order first.",
  );
  assert.equal(
    templateBriefing({ ...FULL, stock: null, unpriced: 1 }).stock,
    "1 request this week has no price yet. Add prices to see what to order first.",
  );
  assert.equal(
    templateBriefing({ ...FULL, stock: null, unpriced: 0 }).stock,
    "No one was turned away this week, so there is nothing to order yet.",
  );
});

test("template: rising and quiet branches", () => {
  assert.equal(templateBriefing(FULL).rising, "Oat milk is rising: 4 requests this week, against 1 in the week before.");
  assert.equal(
    templateBriefing({ ...FULL, rising: { name: "Oat milk", asks: 9, asksBefore: 6, weeks: 4 } }).rising,
    "Oat milk is rising: 9 requests this week, against 6 in the 4 weeks before.",
  );
  assert.equal(
    templateBriefing({ ...FULL, rising: { name: "Oat milk", asks: 3, asksBefore: 0, weeks: 4 } }).rising,
    "Oat milk is new: 3 requests this week, none in the 4 weeks before.",
  );
  assert.equal(templateBriefing({ ...FULL, rising: null }).rising, "Nothing is climbing fast this week.");
  assert.equal(
    templateBriefing(FULL).quiet,
    "No one was turned away for Tahini this week, after 3 requests last week. If you stocked it, that worked.",
  );
  assert.equal(templateBriefing({ ...FULL, quiet: null }).quiet, "Nothing asked for often last week went quiet this week.");
});

test("the template passes its own number check", () => {
  for (const facts of [FULL, { ...FULL, stock: null }, { ...FULL, rising: null, quiet: null }]) {
    assert.ok(briefingIsGrounded(templateBriefing(facts), facts));
  }
});

test("numbersIn strips separators and ignores trailing full stops", () => {
  assert.deepEqual(numbersIn("EGP 1,485.50"), ["1485"]);
  assert.deepEqual(numbersIn("1.5 times"), ["1"]);
  assert.deepEqual(numbersIn("5 requests of 12."), ["5", "12"]);
  assert.deepEqual(numbersIn("no numbers"), []);
});

test("onlyKnownNumbers accepts plain and money forms, rejects a made-up number", () => {
  assert.ok(onlyKnownNumbers("about EGP 1,485 lost, 5 requests", [5, 1485]));
  assert.ok(onlyKnownNumbers("about EGP 1485 lost", [1485]));
  assert.ok(onlyKnownNumbers("nothing here", []));
  assert.equal(onlyKnownNumbers("about EGP 1,500 lost", [5, 1485]), false);
  assert.equal(onlyKnownNumbers("12 requests", allowedNumbers(FULL).rising), false);
});

test("sanitizeFacts accepts valid facts and slices long names", () => {
  assert.deepEqual(sanitizeFacts(FULL), FULL);
  const long = sanitizeFacts({ ...FULL, quiet: { name: ` ${"z".repeat(90)}`, asksBefore: 3 } });
  assert.equal(long?.quiet?.name, "z".repeat(60));
  assert.deepEqual(sanitizeFacts({ ...FULL, stock: null, rising: null, quiet: null })?.stock, null);
});

test("sanitizeFacts rejects bad numbers, missing keys and wrong types", () => {
  assert.equal(sanitizeFacts({ ...FULL, asks: -1 }), null);
  assert.equal(sanitizeFacts({ ...FULL, lost: Number.NaN }), null);
  assert.equal(sanitizeFacts({ ...FULL, lost: 1.5 }), null);
  assert.equal(sanitizeFacts({ ...FULL, lost: 10_000_001 }), null);
  assert.equal(sanitizeFacts({ ...FULL, stock: { name: "Rice", asks: 5 } }), null);
  const noQuiet: Partial<BriefingFacts> = { ...FULL };
  delete noQuiet.quiet;
  assert.equal(sanitizeFacts(noQuiet), null);
  assert.equal(sanitizeFacts({ ...FULL, currency: "egp" }), null);
  assert.equal(sanitizeFacts({ ...FULL, asks: "12" }), null);
  assert.equal(sanitizeFacts({ ...FULL, rising: { name: 7, asks: 4, asksBefore: 1, weeks: 1 } }), null);
  assert.equal(sanitizeFacts({ ...FULL, quiet: { name: "   ", asksBefore: 3 } }), null);
  assert.equal(sanitizeFacts("facts"), null);
  assert.equal(sanitizeFacts(null), null);
  assert.equal(sanitizeFacts([]), null);
});

test("placeholderFacts hides every name", () => {
  const hidden = placeholderFacts(FULL);
  assert.equal(hidden.stock?.name, "{STOCK}");
  assert.equal(hidden.rising?.name, "{RISING}");
  assert.equal(hidden.quiet?.name, "{QUIET}");
  assert.equal(JSON.stringify(hidden).includes("Rice"), false);
});

const GOOD = {
  stock: "Order {STOCK} first: 5 of this week's 12 requests, about EGP 1,485 lost.",
  rising: "{RISING} is climbing: 4 requests this week against 1 last week.",
  quiet: "Nobody asked for {QUIET} this week, after 3 last week.",
};
const reply = (value: object) => JSON.stringify(value);

test("parseBriefing reads good JSON and puts the names back", () => {
  assert.deepEqual(parseBriefing(reply(GOOD), FULL), {
    stock: "Order Rice 5kg first: 5 of this week's 12 requests, about EGP 1,485 lost.",
    rising: "Oat milk is climbing: 4 requests this week against 1 last week.",
    quiet: "Nobody asked for Tahini this week, after 3 last week.",
    source: "ai",
  });
});

test("parseBriefing ignores prose around the JSON", () => {
  const brief = parseBriefing(`Here is the summary:\n${reply(GOOD)}\nHope it helps.`, FULL);
  assert.equal(brief?.quiet, "Nobody asked for Tahini this week, after 3 last week.");
});

test("parseBriefing rejects long, made-up, spelled-out, missing, misplaced and linked text", () => {
  const bad = (patch: object) => parseBriefing(reply({ ...GOOD, ...patch }), FULL);
  assert.equal(bad({ quiet: `{QUIET} ${"a".repeat(200)}` }), undefined);
  assert.equal(bad({ rising: "{RISING} is climbing: 7 requests this week." }), undefined);
  assert.equal(bad({ quiet: "{QUIET} went quiet after 12 last week." }), undefined); // 12 belongs to stock
  assert.equal(bad({ rising: "{RISING} is climbing: four requests this week." }), undefined);
  assert.equal(bad({ quiet: "{QUIET} was asked for twice." }), undefined);
  assert.equal(bad({ stock: "Order this first: 5 requests." }), undefined); // placeholder missing
  assert.equal(bad({ quiet: "Nobody asked for {QUIET} or {STOCK} this week." }), undefined); // wrong sentence
  assert.equal(bad({ quiet: "{QUIET} {QUIET} went quiet." }), undefined); // twice
  assert.equal(bad({ rising: "{RISING} is climbing, see https://example.com" }), undefined);
  assert.equal(bad({ rising: "{RISING} is climbing, mail owner@example.com" }), undefined);
  assert.equal(bad({ rising: "{RISING} is climbing, {OTHER}" }), undefined);
  assert.equal(parseBriefing(reply({ stock: GOOD.stock, rising: GOOD.rising }), FULL), undefined);
  assert.equal(parseBriefing("no json here", FULL), undefined);
  assert.equal(parseBriefing('{"stock": "broken', FULL), undefined);
});

test("parseBriefing forbids a placeholder whose fact is null", () => {
  const facts = { ...FULL, quiet: null };
  assert.equal(parseBriefing(reply(GOOD), facts), undefined);
  const brief = parseBriefing(reply({ ...GOOD, quiet: "Nothing went quiet this week." }), facts);
  assert.equal(brief?.quiet, "Nothing went quiet this week.");
});

test("a name with digits does not trip the number check after substitution", () => {
  const facts = { ...FULL, stock: { name: "7Up 330ml", asks: 5, lost: 1485 } };
  const brief = parseBriefing(reply(GOOD), facts);
  assert.equal(brief?.stock, "Order 7Up 330ml first: 5 of this week's 12 requests, about EGP 1,485 lost.");
  assert.ok(brief && briefingIsGrounded(brief, facts));
  assert.equal(onlyKnownNumbers(brief!.stock, allowedNumbers(facts).stock), false);
});

test("rising names a different item than the one to order first, unless it is the only one", () => {
  const items = [item("Top", 100), item("Climber", 10)];
  const both = factsFor(items, [...asks("Top", 10, 2), ...asks("Climber", 4, 1)]);
  assert.equal(both.stock?.name, "Top");
  assert.equal(both.rising?.name, "Climber");
  // Climber is not rising (1 against 1), so the only rising item is the one to order first.
  const alone = factsFor(items, [...asks("Top", 10, 2), ...asks("Climber", 1, 1)]);
  assert.equal(alone.rising?.name, "Top");
});

test("grounding ignores only each row's own name, so overlapping names don't reject a correct reply", () => {
  const facts: BriefingFacts = {
    currency: "EGP", asks: 9, lost: 400, unpriced: 0,
    stock: { name: "Milk", asks: 4, lost: 400 },
    rising: { name: "Milk 2L", asks: 4, asksBefore: 1, weeks: 1 },
    quiet: null,
  };
  const reply = { ...templateBriefing(facts), source: "ai" as const };
  assert.ok(briefingIsGrounded(reply, facts));
});

test("number words, multipliers, percentages and non-ASCII digits are refused", () => {
  assert.equal(onlyKnownNumbers("sales tripled this week", [3]), true); // words are policed by parseBriefing
  assert.equal(onlyKnownNumbers("٣ requests", [3]), false);
  assert.equal(onlyKnownNumbers("５ requests", [5]), false);
  assert.ok(onlyKnownNumbers("about EGP 1,485.00 lost", [1485]));
  const facts = FULL;
  const bad = JSON.stringify({ stock: "{STOCK} demand tripled.", rising: "{RISING} is up 4 from 1.", quiet: "{QUIET} went quiet after 3." });
  assert.equal(parseBriefing(bad, facts), undefined);
  const pct = JSON.stringify({ stock: "{STOCK}: 5 requests, up 50%.", rising: "{RISING} is up to 4 from 1.", quiet: "{QUIET} went quiet after 3." });
  assert.equal(parseBriefing(pct, facts), undefined);
});

test("briefingFacts carries the Arabic name only when the item has one", () => {
  const rice = { ...item("Rice", 297), name_ar: "أرز" };
  const facts = factsFor([rice, item("Oats", 10)], [...asks("Rice", 5, 5), ...asks("Oats", 4, 1)]);
  assert.equal(facts.stock?.nameAr, "أرز");
  assert.equal(facts.rising && "nameAr" in facts.rising, false);
  // The server's check drops it: the AI wording is English-only.
  assert.equal(sanitizeFacts(facts)?.stock && "nameAr" in (sanitizeFacts(facts)?.stock ?? {}), false);
});

test("Arabic template: three sentences in Arabic, Arabic names where there are, Latin digits", () => {
  const facts: BriefingFacts = {
    ...FULL,
    stock: { ...FULL.stock!, nameAr: "أرز 5 كيلو" },
    rising: { ...FULL.rising!, nameAr: "حليب الشوفان" },
  };
  const brief = templateBriefing(facts, "ar");
  assert.equal(brief.source, "template");
  assert.equal(brief.stock, "اطلب أرز 5 كيلو أولًا: 5 طلبات من إجمالي 12 طلبًا هذا الأسبوع، بخسارة تقارب \u2066EGP 1,485\u2069.");
  assert.equal(brief.rising, "حليب الشوفان في ازدياد: 4 طلبات هذا الأسبوع، مقابل 1 في الأسبوع السابق.");
  // No Arabic name: the English one, kept in its own direction.
  assert.match(brief.quiet, /^لم يُردّ أحد طلب \u2066Tahini\u2069 هذا الأسبوع، بعد 3 طلبات في الأسبوع الماضي\./);
  for (const sentence of [brief.stock, brief.rising, brief.quiet]) {
    assert.match(sentence, /[\u0600-\u06ff]/);
    assert.doesNotMatch(sentence, /[\u0660-\u0669]/);
  }
});

test("Arabic template: the empty and new-item branches", () => {
  const empty = templateBriefing({ ...FULL, asks: 0, lost: 0, unpriced: 0, stock: null, rising: null, quiet: null }, "ar");
  assert.equal(empty.stock, "لم يُردّ أي زبون هذا الأسبوع، لذا لا يوجد ما يلزم طلبه بعد.");
  assert.equal(empty.rising, "لا يوجد صنف يرتفع طلبه بسرعة هذا الأسبوع.");
  assert.equal(empty.quiet, "لم يتراجع الطلب هذا الأسبوع على أي صنف كثر طلبه الأسبوع الماضي.");
  const fresh = templateBriefing({ ...FULL, rising: { name: "Matcha", nameAr: "ماتشا", asks: 2, asksBefore: 0, weeks: 2 } }, "ar");
  assert.equal(fresh.rising, "ماتشا صنف جديد: طلبان هذا الأسبوع، ولم يُطلب في الأسبوعين السابقين.");
  const four = templateBriefing({ ...FULL, rising: { name: "Matcha", nameAr: "ماتشا", asks: 6, asksBefore: 2, weeks: 4 } }, "ar");
  assert.equal(four.rising, "ماتشا في ازدياد: 6 طلبات هذا الأسبوع، مقابل 2 في الأسابيع الـ4 السابقة.");
});
