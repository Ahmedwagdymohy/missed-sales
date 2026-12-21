import { test } from "node:test";
import assert from "node:assert/strict";
import { backInDemand, recoveredMonthly, stockProof } from "./proof.ts";
import { WEEKS_PER_MONTH } from "./report.ts";

const DAY = 24 * 60 * 60 * 1000;
const stockedAt = new Date(Date.UTC(2026, 11, 1, 12));
const at = (days: number) => new Date(stockedAt.getTime() + days * DAY);
/** `count` asks spread evenly over the `days` days before stocking, the first exactly `days` days before. */
const before = (count: number, days: number) => Array.from({ length: count }, (_, i) => at(-days + (i * days) / count));

test("measuring while fewer than 3 days have passed", () => {
  const p = stockProof(stockedAt, [...before(12, 28), at(1)], at(2));
  assert.equal(p.status, "measuring");
  assert.equal(p.perWeekAfter, null);
  assert.equal(p.change, null);
  assert.equal(p.asksBefore, 12);
  assert.equal(p.asksAfter, 1);
  assert.equal(p.perWeekBefore, 3);
  assert.equal(p.daysSince, 2);
});

test("working: 3 a week before, 0.5 a week since (−83%)", () => {
  const p = stockProof(stockedAt, [...before(12, 28), at(5)], at(14));
  assert.equal(p.status, "working");
  assert.equal(p.perWeekBefore, 3);
  assert.equal(p.perWeekAfter, 0.5);
  assert.equal(p.change, -0.83);
  assert.equal(p.daysSince, 14);
});

test("still asked when the rate didn't halve", () => {
  const after = Array.from({ length: 4 }, (_, i) => at(1 + i * 3));
  const p = stockProof(stockedAt, [...before(12, 28), ...after], at(14));
  assert.equal(p.status, "still-asked");
  assert.equal(p.perWeekAfter, 2);
  assert.equal(p.change, -0.33);
});

test("exactly half counts as working", () => {
  const p = stockProof(stockedAt, [...before(8, 28), at(1), at(2), at(3), at(4)], at(14));
  assert.equal(p.perWeekBefore, 2);
  assert.equal(p.perWeekAfter, 2);
  assert.equal(p.status, "still-asked");
  const half = stockProof(stockedAt, [...before(8, 28), at(1), at(2)], at(14));
  assert.equal(half.perWeekAfter, 1);
  assert.equal(half.status, "working");
  assert.equal(half.change, -0.5);
});

test("no asks before: no-baseline, change null, after rate still measured", () => {
  const p = stockProof(stockedAt, [at(1), at(2)], at(7));
  assert.equal(p.status, "no-baseline");
  assert.equal(p.change, null);
  assert.equal(p.perWeekBefore, 0);
  assert.equal(p.perWeekAfter, 2);
});

test("no-baseline before 3 days: after rate still null", () => {
  const p = stockProof(stockedAt, [at(1)], at(1));
  assert.equal(p.status, "no-baseline");
  assert.equal(p.perWeekAfter, null);
});

test("short history: span clamps to 7 days", () => {
  const p = stockProof(stockedAt, [at(-2), at(-1)], at(10));
  assert.equal(p.asksBefore, 2);
  assert.equal(p.perWeekBefore, 2);
});

test("history shorter than the window but over 7 days uses the span from the first ask", () => {
  const p = stockProof(stockedAt, before(7, 14), at(10));
  assert.equal(p.perWeekBefore, 3.5);
});

test("asks older than the window are ignored", () => {
  const p = stockProof(stockedAt, [at(-40), ...before(4, 28)], at(10));
  assert.equal(p.asksBefore, 4);
  assert.equal(p.perWeekBefore, 1);
});

test("an ask exactly at stocking counts as after; one at now counts, later ones don't", () => {
  const now = at(7);
  const p = stockProof(stockedAt, [...before(4, 28), stockedAt, now, at(8)], now);
  assert.equal(p.asksBefore, 4);
  assert.equal(p.asksAfter, 2);
});

test("status and change use unrounded rates", () => {
  // before: 10 in 28 days = 2.5/wk; after: 1 in 5.6 days = 1.25/wk → exactly half → working.
  const p = stockProof(stockedAt, [...before(10, 28), at(1)], at(5.6));
  assert.equal(p.status, "working");
  assert.equal(p.change, -0.5);
  assert.equal(p.perWeekAfter, 1.3);
  assert.equal(p.daysSince, 5.6);
});

test("options change the windows", () => {
  const p = stockProof(stockedAt, [...before(2, 14), at(1)], at(1), { beforeDays: 14, minAfterDays: 1 });
  assert.equal(p.perWeekBefore, 1);
  assert.equal(p.perWeekAfter, 7);
  assert.equal(p.status, "still-asked");
});

test("now before stocking: daysSince 0, measuring", () => {
  const p = stockProof(stockedAt, before(4, 28), at(-1));
  assert.equal(p.daysSince, 0);
  assert.equal(p.status, "measuring");
});

test("invalid dates are skipped", () => {
  const p = stockProof(stockedAt, [new Date(Number.NaN), ...before(4, 28)], at(10));
  assert.equal(p.asksBefore, 4);
});

test("recoveredMonthly: measured drop × price × weeks a month × margin", () => {
  const p = stockProof(stockedAt, [...before(12, 28), at(5)], at(14));
  assert.equal(recoveredMonthly(p, 100, 0.5), Math.round(2.5 * 100 * WEEKS_PER_MONTH * 0.5 * 100) / 100);
  assert.equal(recoveredMonthly(p, 100, 1), 1075);
});

test("recoveredMonthly: null without a price", () => {
  const p = stockProof(stockedAt, [...before(12, 28), at(5)], at(14));
  assert.equal(recoveredMonthly(p, null, 0.5), null);
});

test("recoveredMonthly: 0 while measuring or with no baseline", () => {
  assert.equal(recoveredMonthly(stockProof(stockedAt, before(12, 28), at(1)), 100, 0.5), 0);
  assert.equal(recoveredMonthly(stockProof(stockedAt, [at(1)], at(10)), 100, 0.5), 0);
});

test("recoveredMonthly: never negative when requests rose", () => {
  const after = Array.from({ length: 10 }, (_, i) => at(1 + i));
  const p = stockProof(stockedAt, [...before(4, 28), ...after], at(14));
  assert.equal(p.status, "still-asked");
  assert.equal(recoveredMonthly(p, 100, 0.5), 0);
});

test("backInDemand: 3 or more requests in the last 7 days, all after stocking, at least 3 days on", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = new Date(Date.UTC(2026, 11, 21, 12));
  const ago = (days: number) => new Date(now.getTime() - days * day);
  const stocked = ago(12);
  // Stocked 12 days ago, quiet for a week, then three requests in the last four days.
  const back = backInDemand(stocked, [ago(20), ago(15), ago(4), ago(2.5), ago(0.5)], now);
  assert.equal(back?.asks, 3);
  assert.equal(back?.since.getTime(), ago(4).getTime());
  // Two is not enough.
  assert.equal(backInDemand(stocked, [ago(4), ago(1)], now), null);
  // Requests from before stocking never count, even inside the window.
  assert.equal(backInDemand(ago(5), [ago(6), ago(6), ago(4), ago(1)], now), null);
  // Stocked under 3 days ago: still measuring, never "back".
  assert.equal(backInDemand(ago(2), [ago(1.5), ago(1), ago(0.5)], now), null);
  // Requests older than the window don't count.
  assert.equal(backInDemand(stocked, [ago(9), ago(8), ago(1)], now), null);
});
