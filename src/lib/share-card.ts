// The week as a 1080×1350 picture. This file decides what goes where; ShareWeekButton paints it.
import { money, plural } from "./format.ts";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
/** Most item rows a card shows; the rest become "+ N more". */
export const MAX_ROWS = 6;

export const CARD_COLORS = {
  ground: "#f4f3f1",
  surface: "#ffffff",
  border: "#e6e4e0",
  rule: "#f0eeeb",
  text: "#0a0a0a",
  muted: "#5f5e5b",
  hue: "#1d5fbf",
  hueUnit: "#3d63a0",
} as const;

export type CardWeight = 400 | 500 | 600 | 700;
export type TextDirection = "ltr" | "rtl";

/** One run of text. `y` is the baseline; `align` is physical, whatever the direction. */
export type CardText = {
  kind: "text";
  text: string;
  x: number;
  y: number;
  size: number;
  weight: CardWeight;
  color: string;
  align: "left" | "right";
  direction: TextDirection;
};
export type CardRect = { kind: "rect"; x: number; y: number; width: number; height: number; color: string };
/** A sheet of till paper: square top, torn zigzag bottom. `height` includes the teeth. */
export type CardReceipt = { kind: "receipt"; x: number; y: number; width: number; height: number; tooth: number; fill: string; stroke: string };
export type CardMark = { kind: "mark"; x: number; y: number; size: number };
export type CardOp = CardText | CardRect | CardReceipt | CardMark;

export type ShareCard = {
  width: number;
  height: number;
  background: string;
  ops: CardOp[];
  fileName: string;
  /** For the share sheet. */
  title: string;
  text: string;
  shownItems: number;
  moreItems: number;
};

/** The parts of the week's report the card reads. */
export type ShareCardLine = { item: { name_en: string; name_ar?: string | null }; asks: number; lost: number | null };
export type ShareCardReport = { from: Date; to: Date; asks: number; lost: number; lines: ShareCardLine[] };
export type ShareCardInput = { shopName: string; currency: string; report: ShareCardReport };

/** Width in pixels of `text` at this size and weight. The browser supplies `measureText`; tests supply a stand-in. */
export type Measure = (text: string, size: number, weight: CardWeight) => number;

const RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-ﻼ]/u;
const STRONG_CHAR = /\p{L}/u;

/** Direction of the first letter, as the Unicode bidi algorithm would pick for a paragraph. */
export function textDirection(text: string): TextDirection {
  for (const char of text) {
    if (RTL_CHAR.test(char)) return "rtl";
    if (STRONG_CHAR.test(char)) return "ltr";
  }
  return "ltr";
}

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

/** `text` if it fits in `maxWidth`, else the longest beginning that fits with "…" after it. Never splits a letter from its marks. */
export function fitText(text: string, maxWidth: number, width: (text: string) => number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (width(clean) <= maxWidth) return clean;
  const parts = graphemes(clean);
  let low = 0;
  let high = parts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (width(`${parts.slice(0, middle).join("").trimEnd()}…`) <= maxWidth) low = middle;
    else high = middle - 1;
  }
  return `${parts.slice(0, low).join("").trimEnd()}…`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 24 * 60 * 60 * 1000;

/** The report's last day: `to` is the midnight after it. Noon keeps it clear of clock changes. */
function lastDay(to: Date): Date {
  return new Date(to.getTime() - DAY_MS / 2);
}

/** "5–11 Dec 2026", "28 Nov – 4 Dec 2026", "29 Dec 2026 – 4 Jan 2027". `to` is exclusive, as in the report. */
export function weekRange(from: Date, to: Date): string {
  const last = lastDay(to);
  const end = `${last.getDate()} ${MONTHS[last.getMonth()]} ${last.getFullYear()}`;
  if (from.getFullYear() !== last.getFullYear()) return `${from.getDate()} ${MONTHS[from.getMonth()]} ${from.getFullYear()} – ${end}`;
  if (from.getMonth() !== last.getMonth()) return `${from.getDate()} ${MONTHS[from.getMonth()]} – ${end}`;
  return `${from.getDate()}–${end}`;
}

/** "missed-sales-cafe-nour-2026-12-11.png". A name with no Latin letters or digits becomes "week". */
export function shareFileName(shopName: string, to: Date): string {
  const slug = shopName
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  const last = lastDay(to);
  const date = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(last.getDate()).padStart(2, "0")}`;
  return `missed-sales-${slug || "week"}-${date}.png`;
}

/** Whether there is a week worth putting on a card. */
export function canShareWeek(report: Pick<ShareCardReport, "asks">): boolean {
  return report.asks > 0;
}

const EDGE = 72;
const INNER = 40;
const LEFT = EDGE;
const RIGHT = CARD_WIDTH - EDGE;
const CONTENT = RIGHT - LEFT;
const HERO_SIZES = [176, 160, 144, 128, 112, 96, 84, 72, 60];
const SHEET_TOP = 570;
const SHEET_LIMIT = 1200;
const SHEET_HEAD = 76;
const TOOTH = 12;
const ROW_MIN = 80;
const ROW_MAX = 104;
const MORE_HEIGHT = 60;
const NAME_SIZE = 34;
const SECOND_NAME_SIZE = 30;

/** Everything the painter needs, in drawing order. Call it only when `canShareWeek` is true. */
export function layoutShareCard({ shopName, currency, report }: ShareCardInput, measure: Measure): ShareCard {
  const C = CARD_COLORS;
  const asked = report.lines.filter((line) => line.asks > 0);
  const shown = asked.slice(0, MAX_ROWS);
  const more = asked.length - shown.length;

  const rowsRoom = SHEET_LIMIT - SHEET_TOP - SHEET_HEAD - TOOTH - (more ? MORE_HEIGHT : 16);
  const rowHeight = Math.max(ROW_MIN, Math.min(ROW_MAX, Math.floor(rowsRoom / Math.max(1, shown.length))));
  const sheetHeight = SHEET_HEAD + shown.length * rowHeight + (more ? MORE_HEIGHT : 16) + TOOTH;
  // A short list sits lower, so the space is shared above and below it.
  const shift = Math.min(150, Math.round(Math.max(0, SHEET_LIMIT - SHEET_TOP - sheetHeight) / 2));

  const ops: CardOp[] = [];
  const text = (value: string, x: number, y: number, size: number, weight: CardWeight, color: string, align: "left" | "right" = "left") =>
    ops.push({ kind: "text", text: value, x, y: y + shift, size, weight, color, align, direction: textDirection(value) });

  // Who and when.
  const name = shopName.trim() || "Our shop";
  text(fitText(name, CONTENT, (value) => measure(value, 52, 600)), LEFT, 128, 52, 600, C.text);
  text(`${weekRange(report.from, report.to)} · the last 7 days`, LEFT, 180, 30, 400, C.muted);

  // The figure the card is for.
  text("Lost this week", LEFT, 292, 34, 500, C.muted);
  const amount = money(report.lost);
  const unitGap = (size: number) => Math.round(size * 0.12);
  const unitSize = (size: number) => Math.round(size * 0.3);
  const heroWidth = (size: number) => measure(currency, unitSize(size), 500) + unitGap(size) + measure(amount, size, 700);
  const heroSize = HERO_SIZES.find((size) => heroWidth(size) <= CONTENT) ?? HERO_SIZES[HERO_SIZES.length - 1];
  const heroBase = 292 + 36 + Math.round(heroSize * 0.74);
  text(currency, LEFT, heroBase, unitSize(heroSize), 500, C.hueUnit);
  text(amount, LEFT + measure(currency, unitSize(heroSize), 500) + unitGap(heroSize), heroBase, heroSize, 700, C.hue);
  const summary = `${plural(report.asks, "request")} turned away · ${plural(asked.length, "different item")}`;
  text(summary, LEFT, 526, 34, 500, C.text);

  // The till paper with the items.
  const sheetTop = SHEET_TOP + shift;
  ops.push({ kind: "receipt", x: LEFT, y: sheetTop, width: CONTENT, height: sheetHeight, tooth: TOOTH, fill: C.surface, stroke: C.border });

  const lostHead = `Lost · ${currency}`;
  const lostOf = (line: ShareCardLine) => (line.lost === null ? "no price" : money(line.lost));
  const asksOf = (line: ShareCardLine) => line.asks.toLocaleString("en-US");
  const lostWidth = Math.max(measure(lostHead, 26, 500), ...shown.map((line) => measure(lostOf(line), NAME_SIZE, line.lost === null ? 400 : 700)));
  const asksWidth = Math.max(measure("Asked", 26, 500), ...shown.map((line) => measure(asksOf(line), NAME_SIZE, 500)));
  const lostRight = RIGHT - INNER;
  const asksRight = lostRight - lostWidth - 48;
  const rankX = LEFT + INNER;
  const nameX = rankX + 52;
  const nameRoom = asksRight - asksWidth - 36 - nameX;

  const headBase = SHEET_TOP + 50;
  text("Stock these first", rankX, headBase, 26, 500, C.muted);
  text("Asked", asksRight, headBase, 26, 500, C.muted, "right");
  text(lostHead, lostRight, headBase, 26, 500, C.muted, "right");
  ops.push({ kind: "rect", x: rankX, y: sheetTop + SHEET_HEAD - 2, width: CONTENT - 2 * INNER, height: 2, color: C.border });

  shown.forEach((line, index) => {
    const top = SHEET_TOP + SHEET_HEAD + index * rowHeight;
    const base = top + Math.round(rowHeight / 2) + 12;
    if (index > 0) ops.push({ kind: "rect", x: rankX, y: top + shift - 1, width: CONTENT - 2 * INNER, height: 2, color: C.rule });
    text(String(index + 1), rankX, base, 28, 400, C.muted);

    const first = fitText(line.item.name_en, nameRoom, (value) => measure(value, NAME_SIZE, 600));
    text(first, nameX, base, NAME_SIZE, 600, C.text);
    // The second name (the Arabic one, in the sample shop) follows when there is real room for it.
    const second = line.item.name_ar?.trim();
    const used = measure(first, NAME_SIZE, 600) + 18;
    if (second && second !== line.item.name_en.trim() && nameRoom - used >= 110) {
      const fitted = fitText(second, nameRoom - used, (value) => measure(value, SECOND_NAME_SIZE, 400));
      if (fitted !== "…") text(fitted, nameX + used, base, SECOND_NAME_SIZE, 400, C.muted);
    }

    text(asksOf(line), asksRight, base, NAME_SIZE, 500, C.text, "right");
    if (line.lost === null) text(lostOf(line), lostRight, base, 28, 400, C.muted, "right");
    else text(lostOf(line), lostRight, base, NAME_SIZE, 700, C.text, "right");
  });

  if (more) {
    const top = SHEET_TOP + SHEET_HEAD + shown.length * rowHeight;
    ops.push({ kind: "rect", x: rankX, y: top + shift - 1, width: CONTENT - 2 * INNER, height: 2, color: C.rule });
    text(`+ ${plural(more, "more item")}`, nameX, top + 40, 28, 400, C.muted);
  }

  // Whose card it is. The foot does not move with the list.
  ops.push({ kind: "mark", x: LEFT, y: 1246, size: 44 });
  ops.push({ kind: "text", text: "Missed Sales", x: LEFT + 58, y: 1279, size: 30, weight: 700, color: C.text, align: "left", direction: "ltr" });
  ops.push({ kind: "text", text: "Every “sorry, we don’t have it”, counted", x: RIGHT, y: 1278, size: 24, weight: 400, color: C.muted, align: "right", direction: "ltr" });

  return {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    background: C.ground,
    ops,
    fileName: shareFileName(shopName, report.to),
    title: `${name}: lost this week`,
    text: `${name} turned away ${plural(report.asks, "request")} in the last 7 days, about ${currency} ${money(report.lost)}.`,
    shownItems: shown.length,
    moreItems: more,
  };
}
