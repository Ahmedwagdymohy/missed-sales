import { test } from "node:test";
import assert from "node:assert/strict";
import { changeWords, money } from "./format.ts";

test("money shows whole numbers bare and fractions to the cent", () => {
  assert.equal(money(7220), "7,220");
  assert.equal(money(4.5), "4.50");
  assert.equal(money(1234.25), "1,234.25");
  assert.equal(money(0), "0");
});

test("money and changeWords round float noise to cents", () => {
  assert.equal(money(3 * 2.3 + 0.1), "7");
  assert.equal(money(0.1 + 0.2), "0.30");
  assert.deepEqual(changeWords(3 * 2.3 + 0.1, 7), { text: "same as the 7 days before", sign: 0 });
  assert.equal(changeWords(10.5, 7).text, "+3.50 on the 7 days before");
});
