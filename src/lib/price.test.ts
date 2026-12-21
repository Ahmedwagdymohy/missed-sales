import { test } from "node:test";
import assert from "node:assert/strict";
import { estimatedPrice } from "./price.ts";

test("estimatedPrice keeps sane amounts, rounded to cents", () => {
  assert.equal(estimatedPrice(4.555), 4.56);
  assert.equal(estimatedPrice(145), 145);
  assert.equal(estimatedPrice(99999.99), 99999.99);
});

test("estimatedPrice rejects zero after rounding, out-of-range and non-numbers", () => {
  assert.equal(estimatedPrice(0.004), null);
  assert.equal(estimatedPrice(0), null);
  assert.equal(estimatedPrice(-3), null);
  assert.equal(estimatedPrice(99999.999), null);
  assert.equal(estimatedPrice(Number.NaN), null);
  assert.equal(estimatedPrice("12"), null);
  assert.equal(estimatedPrice(null), null);
});
