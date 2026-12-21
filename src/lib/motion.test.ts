import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTickerQueue, easeOutCubic, tween } from "./motion.ts";

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

const FIXTURE = [
  { itemId: "a", saidAs: ["oatly", "حليب شوفان", "oat milk"] },
  { itemId: "b", saidAs: ["matcha", "ماتشا"] },
  { itemId: "c", saidAs: ["decaf"] },
];

test("easeOutCubic hits 0 and 1, clamps, and never goes down", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(-3), 0);
  assert.equal(easeOutCubic(7), 1);
  let previous = -1;
  for (let i = 0; i <= 100; i++) {
    const value = easeOutCubic(i / 100);
    assert.ok(value >= previous, `not monotonic at ${i}`);
    previous = value;
  }
});

test("tween hits its endpoints", () => {
  assert.equal(tween(0, 7220, 0), 0);
  assert.equal(tween(0, 7220, 1), 7220);
  assert.equal(tween(120, 45.5, 1), 45.5);
  assert.equal(tween(120, 45.5, 0), 120);
  const mid = tween(0, 100, 0.5);
  assert.ok(mid > 50 && mid < 100);
});

test("buildTickerQueue gives [] with nothing to play", () => {
  assert.deepEqual(buildTickerQueue([]), []);
  assert.deepEqual(buildTickerQueue([{ itemId: "a", saidAs: [] }]), []);
});

test("buildTickerQueue plays the fixture in the exact agreed order", () => {
  assert.deepEqual(buildTickerQueue(FIXTURE, 12), [
    { itemId: "a", said: "حليب شوفان" },
    { itemId: "b", said: "matcha" },
    { itemId: "b", said: "ماتشا" },
    { itemId: "c", said: "decaf" },
    { itemId: "a", said: "oatly" },
    { itemId: "a", said: "oat milk" },
  ]);
});

test("buildTickerQueue alternates scripts while both remain", () => {
  const queue = buildTickerQueue(FIXTURE);
  const scripts = queue.slice(0, 3).map((q) => ARABIC.test(q.said));
  assert.deepEqual(scripts, [true, false, true]);
});

test("buildTickerQueue never repeats a spelling, even across lines", () => {
  const queue = buildTickerQueue([
    { itemId: "a", saidAs: ["oatly", "oatly", "حليب"] },
    { itemId: "b", saidAs: ["oatly", "حليب"] },
  ]);
  const said = queue.map((q) => q.said);
  assert.equal(new Set(said).size, said.length);
  assert.deepEqual(said.sort(), ["oatly", "حليب"].sort());
});

test("buildTickerQueue respects max", () => {
  assert.equal(buildTickerQueue(FIXTURE, 4).length, 4);
  assert.equal(buildTickerQueue(FIXTURE, 0).length, 0);
});

test("buildTickerQueue is deterministic and only uses input items", () => {
  assert.deepEqual(buildTickerQueue(FIXTURE), buildTickerQueue(FIXTURE));
  const ids = new Set(FIXTURE.map((l) => l.itemId));
  for (const q of buildTickerQueue(FIXTURE)) assert.ok(ids.has(q.itemId));
});
