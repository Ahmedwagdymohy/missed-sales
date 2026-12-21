import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SCATTER_MAX,
  SCATTER_MIN,
  SCATTER_ROTATION,
  SCATTER_SEED,
  apart,
  chipProgress,
  sceneProgress,
  scatterAll,
  smooth,
} from "./scene.ts";

test("sceneProgress is 0 before, 1 after, about 0.5 mid-way, and 0 with no travel", () => {
  // A 2600 px container with a 1000 px stage: 1600 px of sticky travel.
  assert.equal(sceneProgress(400, 2600, 1000), 0);
  assert.equal(sceneProgress(0, 2600, 1000), 0);
  assert.equal(sceneProgress(-1600, 2600, 1000), 1);
  assert.equal(sceneProgress(-5000, 2600, 1000), 1);
  assert.ok(Math.abs(sceneProgress(-800, 2600, 1000) - 0.5) < 1e-9);
  assert.equal(sceneProgress(-300, 1000, 1000), 0);
  assert.equal(sceneProgress(-300, 600, 1000), 0);
  assert.equal(sceneProgress(Number.NaN, 2600, 1000), 0);
});

test("chipProgress is 0 at p=0 and 1 at p=0.75 and p=1 for every index", () => {
  for (let i = 0; i < 12; i++) {
    assert.equal(chipProgress(0, i, 12), 0, `chip ${i} at 0`);
    assert.equal(chipProgress(0.75, i, 12), 1, `chip ${i} at 0.75`);
    assert.equal(chipProgress(0.9, i, 12), 1, `chip ${i} at 0.9`);
    assert.equal(chipProgress(1, i, 12), 1, `chip ${i} at 1`);
  }
});

test("chipProgress is monotonic and staggered first to last", () => {
  for (let i = 0; i < 12; i++) {
    let previous = -1;
    for (let step = 0; step <= 200; step++) {
      const value = chipProgress(step / 200, i, 12);
      assert.ok(value >= previous, `chip ${i} goes down at ${step}`);
      assert.ok(value >= 0 && value <= 1);
      previous = value;
    }
  }
  const firstStart = (i: number) => {
    for (let step = 0; step <= 1000; step++) if (chipProgress(step / 1000, i, 12) > 0) return step;
    return Infinity;
  };
  assert.ok(firstStart(0) <= firstStart(11));
  for (let step = 0; step <= 100; step++) {
    assert.ok(chipProgress(step / 100, 0, 12) >= chipProgress(step / 100, 11, 12));
  }
});

test("smooth keeps its endpoints and never goes down", () => {
  assert.equal(smooth(0), 0);
  assert.equal(smooth(1), 1);
  assert.equal(smooth(-1), 0);
  assert.equal(smooth(2), 1);
  let previous = -1;
  for (let i = 0; i <= 100; i++) {
    const value = smooth(i / 100);
    assert.ok(value >= previous);
    previous = value;
  }
});

test("scatterAll is deterministic", () => {
  assert.deepEqual(scatterAll(12), scatterAll(12));
  assert.deepEqual(scatterAll(12), scatterAll(12, SCATTER_SEED));
  assert.notDeepEqual(scatterAll(12, SCATTER_SEED), scatterAll(12, SCATTER_SEED + 1));
});

test("scatterAll(12) is in range, distinct, and every pair meets the separation rule", () => {
  const points = scatterAll(12);
  assert.equal(points.length, 12);
  for (const point of points) {
    assert.ok(point.x >= SCATTER_MIN && point.x <= SCATTER_MAX, `x ${point.x}`);
    assert.ok(point.y >= SCATTER_MIN && point.y <= SCATTER_MAX, `y ${point.y}`);
    assert.ok(Math.abs(point.r) <= SCATTER_ROTATION, `r ${point.r}`);
  }
  assert.equal(new Set(points.map((p) => `${p.x},${p.y}`)).size, 12);
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < i; j++) {
      assert.ok(apart(points[i], points[j]), `chips ${j} and ${i} are too close`);
    }
  }
});
