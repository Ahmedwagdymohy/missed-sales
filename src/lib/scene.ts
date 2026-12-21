// Pure helpers for the landing's scroll-driven collapse scene. No React, no "@/" imports: tested with node --test.

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Progress 0..1 of a sticky scene.
 * `top` is the container's getBoundingClientRect().top, `height` its height, and `viewport` the sticky stage's
 * height (the exact sticky travel is height - viewport). 0 when there is no travel.
 */
export function sceneProgress(top: number, height: number, viewport: number): number {
  const travel = height - viewport;
  if (!(travel > 0)) return 0;
  return clamp01(-top / travel);
}

/**
 * One chip's local progress 0..1 at scene progress p.
 * Chips run on q = min(1, p / end), so the scroll after `end` holds the finished state.
 * Chip i starts at (i / count) * spread of q and lasts (1 - spread) of it. Every chip is at 1 once p >= end.
 */
export function chipProgress(p: number, index: number, count: number, spread = 0.5, end = 0.75): number {
  const q = end > 0 ? clamp01(p / end) : 1;
  if (q >= 1) return 1;
  if (count <= 0) return q;
  const s = clamp01(spread);
  const start = (Math.min(Math.max(index, 0), count - 1) / count) * s;
  const duration = 1 - s;
  if (duration <= 0) return q >= start ? 1 : 0;
  return clamp01((q - start) / duration);
}

/** Smooth ease-in-out (smoothstep) on t, clamped to 0..1. Keeps 0 at 0 and exactly 1 at 1. */
export function smooth(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** mulberry32: a tiny deterministic PRNG returning floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SCATTER_MIN = 12;
export const SCATTER_MAX = 88;
export const SCATTER_ROTATION = 8;
/** Two chips are apart when |Δx| >= SEPARATION_X or |Δy| >= SEPARATION_Y (percent of the field). */
export const SEPARATION_X = 22;
export const SEPARATION_Y = 16;
const ATTEMPTS = 50;
/** The smallest seed >= 7 for which scatterAll(12) meets the separation rule for every pair (7 to 13 do not). */
export const SCATTER_SEED = 14;

export type ScatterPoint = { x: number; y: number; r: number };

export function apart(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  return Math.abs(a.x - b.x) >= SEPARATION_X || Math.abs(a.y - b.y) >= SEPARATION_Y;
}

/**
 * Deterministic starting points for `count` chips: centres in percent of the field (x and y 12..88) and a
 * rotation in degrees (-8..8). One mulberry32 stream in index order; each chip tries up to 50 positions and
 * keeps the first that is apart from every earlier chip, or the last attempt if none is.
 */
export function scatterAll(count: number, seed = SCATTER_SEED): ScatterPoint[] {
  const random = mulberry32(seed);
  const span = SCATTER_MAX - SCATTER_MIN;
  const points: ScatterPoint[] = [];
  for (let i = 0; i < count; i++) {
    let candidate: ScatterPoint = { x: 50, y: 50, r: 0 };
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      candidate = {
        x: round2(SCATTER_MIN + random() * span),
        y: round2(SCATTER_MIN + random() * span),
        r: round2((random() * 2 - 1) * SCATTER_ROTATION),
      };
      if (points.every((point) => apart(point, candidate))) break;
    }
    points.push(candidate);
  }
  return points;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
