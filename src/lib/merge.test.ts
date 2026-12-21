import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeLines, mergeTargets, mergedItem, type MergeItem } from "./merge.ts";
import { stockProof } from "./proof.ts";
import { buildWeekReport, type ReportAsk } from "./report.ts";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(Date.UTC(2026, 11, 21, 12));
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY).toISOString();

function item(id: string, extra: Partial<MergeItem> = {}): MergeItem {
  return { id, name_en: id, name_ar: null, price: null, price_source: "none", known_words: [], stocked_at: null, ...extra };
}

function ask(id: number, itemId: string, days: number, said = "x"): ReportAsk {
  return { id, item_id: itemId, said, via: "typed", visitor: null, created_at: daysAgo(days) };
}

test("requests move to the target and the source disappears", () => {
  const items = [item("latte", { name_en: "Oat milk latte" }), item("shofan", { name_en: "Laban shofan" }), item("brew")];
  const asks = [ask(1, "latte", 1), ask(2, "shofan", 1), ask(3, "shofan", 2), ask(4, "brew", 1)];
  const merged = mergeLines(items, asks, [{ source: "shofan", target: "latte" }]);
  assert.deepEqual(merged.items.map((i) => i.id), ["latte", "brew"]);
  assert.deepEqual(merged.asks.map((a) => a.item_id), ["latte", "latte", "latte", "brew"]);
  const report = buildWeekReport(merged.items as never, merged.asks, now);
  assert.equal(report.lines.find((line) => line.item.id === "latte")?.asks, 3);
  assert.equal(report.asks, 4, "no request is lost or counted twice");
});

test("the target learns the source's names and words, without repeats", () => {
  const target = item("t", { name_en: "Oat milk latte", known_words: ["oat milk", "oat latte"] });
  const source = item("s", { name_en: "Laban shofan", name_ar: "لبن شوفان", known_words: ["OAT MILK", "halib shofan"] });
  assert.deepEqual(mergedItem(target, source).known_words, ["oat milk", "oat latte", "Laban shofan", "لبن شوفان", "halib shofan"]);
  assert.equal(mergedItem(target, source).name_ar, "لبن شوفان");
});

test("price: the owner's price wins, then the target's, then the source's", () => {
  const owner = { price: 145, price_source: "owner" as const };
  const estimate = { price: 120, price_source: "estimate" as const };
  const none = { price: null, price_source: "none" as const };
  assert.equal(mergedItem(item("t", owner), item("s", { ...owner, price: 99 })).price, 145);
  assert.equal(mergedItem(item("t", estimate), item("s", owner)).price, 145);
  assert.equal(mergedItem(item("t", estimate), item("s", owner)).price_source, "owner");
  assert.equal(mergedItem(item("t", estimate), item("s", { ...estimate, price: 80 })).price, 120);
  assert.equal(mergedItem(item("t", none), item("s", estimate)).price, 120);
  assert.equal(mergedItem(item("t", none), item("s", none)).price, null);
});

test("a merged stocked item keeps the earlier stocked date, and the proof counts both items' requests", () => {
  const stockedTarget = daysAgo(5);
  const stockedSource = daysAgo(9);
  assert.equal(mergedItem(item("t", { stocked_at: stockedTarget }), item("s", { stocked_at: stockedSource })).stocked_at, stockedSource);
  assert.equal(mergedItem(item("t"), item("s", { stocked_at: stockedSource })).stocked_at, stockedSource);
  assert.equal(mergedItem(item("t", { stocked_at: stockedTarget }), item("s")).stocked_at, stockedTarget);
  assert.equal(mergedItem(item("t"), item("s")).stocked_at, null);

  // The target was stocked 10 days ago. Before it: 8 requests on the target and 4 spelt differently (the source).
  const target = item("t", { stocked_at: daysAgo(10) });
  const asks = [
    ...Array.from({ length: 8 }, (_, i) => ask(i, "t", 12 + i * 2)),
    ...Array.from({ length: 4 }, (_, i) => ask(100 + i, "s", 13 + i * 3)),
    ask(200, "s", 2),
  ];
  const merged = mergeLines([target, item("s")], asks, [{ source: "s", target: "t" }]);
  const stocked = merged.items[0];
  const times = merged.asks.filter((a) => a.item_id === "t").map((a) => new Date(a.created_at));
  const proof = stockProof(new Date(stocked.stocked_at!), times, now);
  assert.equal(proof.asksBefore, 12);
  assert.equal(proof.asksAfter, 1);
  assert.equal(proof.status, "working");
});

test("chains and missing items: a into b then b into c sends a's requests to c; a stale merge is skipped", () => {
  const items = [item("a"), item("b"), item("c")];
  const asks = [ask(1, "a", 1), ask(2, "b", 1), ask(3, "c", 1)];
  const merged = mergeLines(items, asks, [
    { source: "a", target: "b" },
    { source: "b", target: "c" },
    { source: "a", target: "c" },
    { source: "gone", target: "c" },
    { source: "c", target: "c" },
  ]);
  assert.deepEqual(merged.items.map((i) => i.id), ["c"]);
  assert.deepEqual(merged.asks.map((a) => a.item_id), ["c", "c", "c"]);
  assert.deepEqual([...mergeTargets([{ source: "a", target: "b" }, { source: "b", target: "a" }]).entries()], []);
});

test("no merges leaves everything as it was", () => {
  const items = [item("a")];
  const asks = [ask(1, "a", 1)];
  assert.deepEqual(mergeLines(items, asks, []), { items, asks });
});
