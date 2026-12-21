import { test } from "node:test";
import assert from "node:assert/strict";
import { STARTER_ITEMS, starterRows, type StarterKind } from "./starter-items.ts";
import { findKnownWord } from "./match.ts";
import { normalizeSaid } from "./normalize.ts";

const KINDS: StarterKind[] = ["cafe", "pharmacy", "grocery", "bakery"];

/** Brand names that are often used for these products. None may appear in the dictionary. */
const BRANDS = [
  "oatly", "alpro", "nescafe", "starbucks", "lipton", "nutella", "lotus", "pepsi", "coca", "cola", "fanta", "sprite",
  "indomie", "panadol", "adol", "brufen", "nurofen", "advil", "tylenol", "voltaren", "strepsils", "vicks", "betadine",
  "dettol", "pampers", "huggies", "bebelac", "similac", "band aid", "bandaid", "chapstick", "vaseline", "nivea",
  "duracell", "energizer", "iphone", "samsung", "cinnabon", "dunkin", "krispy", "oreo", "kitkat", "galaxy", "abu auf",
];

function rowsOf(kind: StarterKind) {
  return starterRows(kind).map((row, index) => ({ id: String(index), ...row }));
}

test("each shop kind has about 25 items, each with an Arabic name and 5 to 10 words", () => {
  for (const kind of KINDS) {
    const items = STARTER_ITEMS[kind];
    assert.ok(items.length >= 23 && items.length <= 28, `${kind}: ${items.length} items`);
    for (const item of items) {
      assert.ok(item.en.length >= 1 && item.en.length <= 80, item.en);
      assert.ok(/[؀-ۿ]/.test(item.ar) && item.ar.length <= 80, `${item.en}: Arabic name`);
      assert.ok(item.words.length >= 5 && item.words.length <= 10, `${item.en}: ${item.words.length} words`);
      for (const word of item.words) assert.ok(word.length <= 120 && normalizeSaid(word), `${item.en}: "${word}"`);
      assert.ok(item.words.some((word) => /[؀-ۿ]/.test(word)), `${item.en}: an Arabic word`);
    }
  }
});

test("no word or name belongs to two items of the same kind", () => {
  for (const kind of KINDS) {
    const owner = new Map<string, string>();
    for (const item of STARTER_ITEMS[kind]) {
      const keys = new Set([item.en, item.ar, ...item.words].map(normalizeSaid));
      for (const key of keys) {
        const other = owner.get(key);
        assert.ok(other === undefined, `${kind}: "${key}" is in ${other} and ${item.en}`);
        owner.set(key, item.en);
      }
    }
  }
});

test("no brand names", () => {
  for (const kind of KINDS) {
    for (const item of STARTER_ITEMS[kind]) {
      for (const text of [item.en, item.ar, ...item.words]) {
        const key = ` ${normalizeSaid(text)} `;
        for (const brand of BRANDS) assert.ok(!key.includes(` ${brand} `) && !key.includes(` ${brand}`), `${item.en}: "${text}" looks like ${brand}`);
      }
    }
  }
});

test("words in other scripts land on one item with no AI", () => {
  const cafe = rowsOf("cafe");
  for (const said of ["oat milk", "حليب شوفان", "laban shofan", "lait d'avoine", "leche de avena"]) {
    assert.equal(findKnownWord(cafe, said)?.name_en, "Oat milk", said);
  }
  const bakery = rowsOf("bakery");
  for (const said of ["كرواسون لوز", "croissant amande", "krwason loz", "Almond Croissant"]) {
    assert.equal(findKnownWord(bakery, said)?.name_en, "Almond croissant", said);
  }
  const pharmacy = rowsOf("pharmacy");
  assert.equal(findKnownWord(pharmacy, "باراسيتامول")?.name_en, "Paracetamol");
  assert.equal(findKnownWord(pharmacy, "ibuprofeno")?.name_en, "Ibuprofen");
});

test("a shop of another kind gets no starter items", () => {
  assert.deepEqual(starterRows("other"), []);
  assert.deepEqual(starterRows("bookshop"), []);
});
