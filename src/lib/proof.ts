// What happened to requests for an item after the shop stocked it: measured, not projected.
import { monthlyProjection } from "./report.ts";

export type ProofStatus = "measuring" | "working" | "still-asked" | "no-baseline";

export type StockProof = {
  stockedAt: Date;
  /** Fractional days since stocking (never negative). Floor it for display. */
  daysSince: number;
  asksBefore: number;
  asksAfter: number;
  /** Requests a week before stocking, 1 decimal. */
  perWeekBefore: number;
  /** Requests a week since stocking, 1 decimal; null while fewer than minAfterDays have passed. */
  perWeekAfter: number | null;
  /** (after − before) ÷ before, 2 decimals (−0.83 is an 83% drop); null while measuring or with no baseline. */
  change: number | null;
  status: ProofStatus;
};

export type StockProofOptions = {
  /** How far back before stocking to look. Default 28. */
  beforeDays?: number;
  /** Days after stocking before the after-rate counts. Default 3. */
  minAfterDays?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** A short history is still measured over at least this many days, so one recent request isn't "7 a week". */
const MIN_SPAN_DAYS = 7;
/** "Working" means the weekly rate at least halved. */
const WORKING_RATIO = 0.5;

function round(value: number, places: number): number {
  const f = 10 ** places;
  return Math.round(value * f) / f;
}

export function stockProof(
  stockedAt: Date,
  askTimes: readonly Date[],
  now: Date,
  opts: StockProofOptions = {},
): StockProof {
  const beforeDays = opts.beforeDays ?? 28;
  const minAfterDays = opts.minAfterDays ?? 3;
  const stocked = stockedAt.getTime();
  const windowStart = stocked - beforeDays * DAY_MS;
  const end = now.getTime();

  let asksBefore = 0;
  let asksAfter = 0;
  let firstBefore = Infinity;
  for (const at of askTimes) {
    const t = at.getTime();
    if (!Number.isFinite(t)) continue;
    if (t >= windowStart && t < stocked) {
      asksBefore++;
      if (t < firstBefore) firstBefore = t;
    } else if (t >= stocked && t <= end) {
      asksAfter++;
    }
  }

  const daysSince = Math.max(0, (end - stocked) / DAY_MS);

  let spanDays = beforeDays;
  if (asksBefore > 0 && firstBefore > windowStart) {
    spanDays = Math.min(beforeDays, Math.max(MIN_SPAN_DAYS, (stocked - firstBefore) / DAY_MS));
  }
  const rateBefore = asksBefore === 0 || spanDays <= 0 ? 0 : asksBefore / (spanDays / 7);

  const measured = daysSince >= minAfterDays;
  const rateAfter = measured ? asksAfter / (Math.max(daysSince, 1) / 7) : null;

  let status: ProofStatus;
  let change: number | null = null;
  if (asksBefore === 0) {
    status = "no-baseline";
  } else if (rateAfter === null) {
    status = "measuring";
  } else {
    status = rateAfter <= WORKING_RATIO * rateBefore ? "working" : "still-asked";
    change = round((rateAfter - rateBefore) / rateBefore, 2);
  }

  return {
    stockedAt,
    daysSince,
    asksBefore,
    asksAfter,
    perWeekBefore: round(rateBefore, 1),
    perWeekAfter: rateAfter === null ? null : round(rateAfter, 1),
    change,
    status,
  };
}

/**
 * Money a month the stocked item now earns from demand it used to turn away: the measured drop in weekly
 * requests, projected like the rest of the report. null without a price; 0 until there is a measured drop.
 */
export function recoveredMonthly(proof: StockProof, price: number | null, margin: number): number | null {
  if (price === null) return null;
  if (proof.status === "measuring" || proof.status === "no-baseline" || proof.perWeekAfter === null) return 0;
  return monthlyProjection(Math.max(0, proof.perWeekBefore - proof.perWeekAfter), price, margin);
}

/** "Back" means at least this many requests in the last BACK_WINDOW_DAYS, all after stocking. */
export const BACK_MIN_ASKS = 3;
export const BACK_WINDOW_DAYS = 7;

export type BackInDemand = {
  /** Requests in the window, all since stocking. */
  asks: number;
  /** The first of them. */
  since: Date;
};

/**
 * A stocked item customers are asking for again, so it may be out of stock again: at least 3 requests in the last
 * 7 days, every one of them after stocking, and stocked at least `minAfterDays` (3) ago, so the requests of the
 * day it was stocked don't count. Null when it isn't back.
 */
export function backInDemand(
  stockedAt: Date,
  askTimes: readonly Date[],
  now: Date,
  opts: { minAfterDays?: number } = {},
): BackInDemand | null {
  const minAfterDays = opts.minAfterDays ?? 3;
  const stocked = stockedAt.getTime();
  const end = now.getTime();
  if ((end - stocked) / DAY_MS < minAfterDays) return null;
  const from = Math.max(stocked, end - BACK_WINDOW_DAYS * DAY_MS);
  let asks = 0;
  let first = Infinity;
  for (const at of askTimes) {
    const t = at.getTime();
    if (!Number.isFinite(t) || t < from || t > end) continue;
    asks += 1;
    if (t < first) first = t;
  }
  return asks >= BACK_MIN_ASKS ? { asks, since: new Date(first) } : null;
}
