/** An AI price estimate, kept only if it is a sane positive amount once rounded to cents. */
export function estimatedPrice(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const cents = Math.round(raw * 100) / 100;
  return cents > 0 && cents < 100000 ? cents : null;
}
