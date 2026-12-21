import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  MAX_ROWS,
  canShareWeek,
  fitText,
  layoutShareCard,
  shareFileName,
  textDirection,
  weekRange,
  type CardText,
  type Measure,
  type ShareCardLine,
  type ShareCardReport,
} from "./share-card.ts";

/** Every character is 0.55 em wide: close enough to a real face to test fitting. */
const measure: Measure = (text, size) => Array.from(text).length * size * 0.55;
const widthAt = (size: number) => (text: string) => measure(text, size, 400);

function line(name: string, asks: number, lost: number | null, arabic: string | null = null): ShareCardLine {
  return { item: { name_en: name, name_ar: arabic }, asks, lost };
}

function week(lines: ShareCardLine[]): ShareCardReport {
  return {
    from: new Date(2026, 11, 5),
    to: new Date(2026, 11, 12),
    asks: lines.reduce((sum, each) => sum + each.asks, 0),
    lost: lines.reduce((sum, each) => sum + (each.lost ?? 0), 0),
    lines,
  };
}

const texts = (card: { ops: { kind: string }[] }) => card.ops.filter((op): op is CardText => op.kind === "text");
const find = (card: { ops: { kind: string }[] }, value: string) => texts(card).find((op) => op.text === value);

test("textDirection follows the first letter, skipping digits and punctuation", () => {
  assert.equal(textDirection("Oat milk"), "ltr");
  assert.equal(textDirection("حليب شوفان"), "rtl");
  assert.equal(textDirection("2 × قهوة"), "rtl");
  assert.equal(textDirection("Oatly حليب"), "ltr");
  assert.equal(textDirection("עוגה"), "rtl");
  assert.equal(textDirection("दूध"), "ltr");
  assert.equal(textDirection("1,250"), "ltr");
});

test("fitText leaves short text alone and ends long text with an ellipsis inside the width", () => {
  const width = widthAt(20);
  assert.equal(fitText("Oat milk", 500, width), "Oat milk");
  const cut = fitText("Gluten-free chocolate cake with hazelnuts", 200, width);
  assert.ok(cut.endsWith("…"));
  assert.ok(width(cut) <= 200);
  assert.ok(width(`${cut.slice(0, -1)}xx…`) > 200, "it keeps as much as fits");
  assert.ok(!cut.includes(" …"), "no space before the ellipsis");
});

test("fitText tidies whitespace and never splits a letter from its marks", () => {
  assert.equal(fitText("  Oat \n milk ", 500, widthAt(20)), "Oat milk");
  // Each cluster is a base letter plus a combining mark; a cut must keep them together.
  const cut = fitText("éééééé", 4, (text) => Array.from(text.normalize("NFC")).length);
  assert.equal(cut.normalize("NFC"), "ééé…");
  assert.equal(fitText("abcdef", 0, widthAt(20)), "…");
});

test("weekRange names the seven days, with `to` exclusive", () => {
  assert.equal(weekRange(new Date(2026, 11, 5), new Date(2026, 11, 12)), "5–11 Dec 2026");
  assert.equal(weekRange(new Date(2026, 10, 28), new Date(2026, 11, 5)), "28 Nov – 4 Dec 2026");
  assert.equal(weekRange(new Date(2026, 11, 29), new Date(2027, 0, 5)), "29 Dec 2026 – 4 Jan 2027");
});

test("shareFileName is safe on any phone, whatever the shop is called", () => {
  const to = new Date(2026, 11, 12);
  assert.equal(shareFileName("Café Nour", to), "missed-sales-cafe-nour-2026-12-11.png");
  assert.equal(shareFileName("  Joe's / Deli #2 ", to), "missed-sales-joe-s-deli-2-2026-12-11.png");
  assert.equal(shareFileName("كافيه نور", to), "missed-sales-week-2026-12-11.png");
  assert.match(shareFileName("a".repeat(200), to), /^missed-sales-a{40}-2026-12-11\.png$/);
});

test("canShareWeek is false for a week with no requests", () => {
  assert.equal(canShareWeek({ asks: 0 }), false);
  assert.equal(canShareWeek({ asks: 1 }), true);
});

test("the card carries the shop, the dates, the total, the requests and each item", () => {
  const report = week([line("Oat milk", 12, 1080, "حليب شوفان"), line("Decaf", 5, 250), line("Last week only", 0, 0)]);
  const card = layoutShareCard({ shopName: "Café Nour", currency: "EGP", report }, measure);

  assert.equal(card.width, CARD_WIDTH);
  assert.equal(card.height, CARD_HEIGHT);
  assert.equal(card.fileName, "missed-sales-cafe-nour-2026-12-11.png");
  assert.equal(card.shownItems, 2);
  assert.equal(card.moreItems, 0);
  assert.equal(card.text, "Café Nour turned away 17 requests in the last 7 days, about EGP 1,330.");

  for (const wanted of ["Café Nour", "5–11 Dec 2026 · the last 7 days", "EGP", "1,330", "17 requests turned away · 2 different items", "Oat milk", "12", "1,080", "Decaf", "250", "Missed Sales"]) {
    assert.ok(find(card, wanted), `missing “${wanted}”`);
  }
  assert.equal(find(card, "Last week only"), undefined, "items nobody asked for this week stay off");
  assert.equal(find(card, "حليب شوفان")?.direction, "rtl");
  assert.equal(find(card, "Oat milk")?.direction, "ltr");
  assert.ok(card.ops.some((op) => op.kind === "mark"));

  const hero = find(card, "1,330");
  assert.ok(hero && texts(card).every((op) => op.size <= hero.size), "the total is the biggest thing on the card");
});

test("more items than fit are capped and counted", () => {
  const many = Array.from({ length: 9 }, (_, index) => line(`Item ${index + 1}`, 9 - index, (9 - index) * 10));
  const card = layoutShareCard({ shopName: "Shop", currency: "USD", report: week(many) }, measure);
  assert.equal(card.shownItems, MAX_ROWS);
  assert.equal(card.moreItems, 3);
  assert.ok(find(card, "+ 3 more items"));
  assert.ok(find(card, "Item 6"));
  assert.equal(find(card, "Item 7"), undefined);

  const seven = layoutShareCard({ shopName: "Shop", currency: "USD", report: week(many.slice(0, 7)) }, measure);
  assert.ok(find(seven, "+ 1 more item"));
});

test("nothing leaves the card or runs into its neighbour, with long names and huge amounts", () => {
  const long = "Extra large gluten-free double chocolate hazelnut celebration cake";
  const lines = [
    line(long, 1234, 12345678.5, "كعكة الشوكولاتة والبندق الخالية من الغلوتين للاحتفالات الكبيرة"),
    line("حليب الشوفان العضوي الخالي من السكر المضاف بالحجم العائلي الكبير", 40, null),
    ...Array.from({ length: 8 }, (_, index) => line(`Item ${index}`, 3, 4.5)),
  ];
  const card = layoutShareCard({ shopName: `${long} and coffee house`, currency: "EGP", report: week(lines) }, measure);

  for (const op of texts(card)) {
    const width = measure(op.text, op.size, op.weight);
    const left = op.align === "left" ? op.x : op.x - width;
    assert.ok(left >= 72 - 0.5 && left + width <= CARD_WIDTH - 72 + 0.5, `“${op.text}” leaves the margins`);
    assert.ok(op.y - op.size > 0 && op.y < CARD_HEIGHT - 40, `“${op.text}” leaves the card`);
  }

  // Runs on one baseline must not overlap.
  const byRow = new Map<number, CardText[]>();
  for (const op of texts(card)) byRow.set(op.y, [...(byRow.get(op.y) ?? []), op]);
  for (const row of byRow.values()) {
    const spans = row
      .map((op) => {
        const width = measure(op.text, op.size, op.weight);
        const left = op.align === "left" ? op.x : op.x - width;
        return { left, right: left + width, text: op.text };
      })
      .sort((a, b) => a.left - b.left);
    for (let index = 1; index < spans.length; index++) {
      assert.ok(spans[index].left >= spans[index - 1].right, `“${spans[index - 1].text}” runs into “${spans[index].text}”`);
    }
  }

  assert.ok(texts(card).some((op) => op.text.endsWith("…") && op.direction === "rtl"), "the Arabic name is cut with an ellipsis");
  assert.ok(find(card, "no price"));
  const receipt = card.ops.find((op) => op.kind === "receipt");
  assert.ok(receipt && receipt.kind === "receipt" && receipt.y + receipt.height <= 1200, "the item sheet stays above the foot");
});

test("a huge total shrinks to fit rather than overflowing", () => {
  const small = layoutShareCard({ shopName: "Shop", currency: "USD", report: week([line("Tea", 2, 90)]) }, measure);
  const huge = layoutShareCard({ shopName: "Shop", currency: "USD", report: week([line("Tea", 2, 987654321.25)]) }, measure);
  const smallHero = find(small, "90");
  const hugeHero = find(huge, "987,654,321.25");
  assert.ok(smallHero && hugeHero && hugeHero.size < smallHero.size);
  assert.ok(hugeHero.x + measure(hugeHero.text, hugeHero.size, 700) <= CARD_WIDTH - 72);
});
