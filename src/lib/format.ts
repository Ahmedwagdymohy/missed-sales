/** Rounds to whole cents, so float sums like 3 × 2.3 + 0.1 compare and print as 7. */
export function toCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** "7,220" for whole amounts, "4.50" when there are cents. */
export function money(amount: number): string {
  const rounded = toCents(amount);
  const digits = Number.isInteger(rounded) ? 0 : 2;
  return rounded.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** "+4 on the 7 days before", "−2 on the 7 days before", "same as the 7 days before". */
export function changeWords(now: number, before: number, unit = ""): { text: string; sign: -1 | 0 | 1 } {
  const diff = toCents(now) - toCents(before);
  if (before === 0 && now > 0) return { text: `${unit}${money(now)} new this week`, sign: 1 };
  if (toCents(diff) === 0) return { text: "same as the 7 days before", sign: 0 };
  const sign = diff > 0 ? 1 : -1;
  return { text: `${sign > 0 ? "+" : "−"}${unit}${money(Math.abs(diff))} on the 7 days before`, sign };
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
