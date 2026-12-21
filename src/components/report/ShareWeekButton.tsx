"use client";
import { useState } from "react";
import { canShareWeek, layoutShareCard, type CardOp, type CardWeight, type ShareCard, type ShareCardReport } from "@/lib/share-card";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./stock-strings";
import "./share-card.css";

type Props = { report: ShareCardReport | null; shopName: string; currency: string };
/** Kept as a kind, not text, so a note on screen follows a language switch. */
type Note = { kind: "saved"; fileName: string } | { kind: "failed" } | { kind: "empty" };

const MARK_PATH = "M5 2h14v15l-2.33 2-2.34-2-2.33 2-2.33-2-2.34 2L5 17z";
const FONT_WAIT_MS = 4000;

/** "Share this week": draws the week as a picture in the browser and hands it to the share sheet, or saves it. */
export function ShareWeekButton({ report, shopName, currency }: Props) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const empty = report !== null && !canShareWeek(report);

  async function share() {
    if (!report || empty || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const { blob, card } = await renderCard({ shopName, currency, report });
      const outcome = await deliver(blob, card);
      setNote(outcome === "saved" ? { kind: "saved", fileName: card.fileName } : null);
    } catch {
      setNote({ kind: "failed" });
    } finally {
      setBusy(false);
    }
  }

  const shown: Note | null = empty ? { kind: "empty" } : note;
  const isError = shown?.kind === "failed";
  const text = !shown ? null : shown.kind === "saved" ? t.saved(shown.fileName) : shown.kind === "failed" ? t.shareFailed : t.nothingToShare;

  return (
    <>
      <button
        type="button"
        className="button share-week"
        disabled={!report || empty || busy}
        aria-busy={busy}
        aria-describedby="share-week-note"
        onClick={share}
      >
        <ShareIcon />
        {busy ? t.making : t.share}
      </button>
      <p id="share-week-note" role={isError ? "alert" : "status"} className={`share-note${isError ? " is-error" : ""}`} hidden={!shown}>
        {text}
      </p>
    </>
  );
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 10V2M5 4.5 8 1.5l3 3M3 8v5.5h10V8" />
    </svg>
  );
}

/** The first family of a next/font variable, without its metric-matched fallback (which would win over the Arabic face). */
function fontFamily(variable: string): string | null {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable);
  return value.split(",")[0]?.trim() || null;
}

async function renderCard(input: { shopName: string; currency: string; report: ShareCardReport }): Promise<{ blob: Blob; card: ShareCard }> {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no 2d canvas");

  const families = [fontFamily("--font-geist"), fontFamily("--font-arabic"), "system-ui", "sans-serif"].filter(Boolean).join(", ");
  const font = (size: number, weight: CardWeight) => `${weight} ${size}px ${families}`;

  // Ask for every weight the card uses, with the card's own words, so the right script subsets arrive before measuring.
  const words = [input.shopName, input.currency, ...input.report.lines.flatMap((line) => [line.item.name_en, line.item.name_ar ?? ""]), "Missed Sales 0123456789 ·–…+,."].join(" ");
  const weights: CardWeight[] = [400, 500, 600, 700];
  const loading = Promise.all(weights.map((weight) => document.fonts.load(font(40, weight), words)))
    .then(() => document.fonts.ready)
    .catch(() => undefined);
  // A font that will not load must not block the card; the system face stands in.
  await Promise.race([loading, new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS))]);

  const card = layoutShareCard(input, (text, size, weight) => {
    context.font = font(size, weight);
    return context.measureText(text).width;
  });

  canvas.width = card.width;
  canvas.height = card.height;
  context.fillStyle = card.background;
  context.fillRect(0, 0, card.width, card.height);
  for (const op of card.ops) paint(context, op, font);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("no image");
  return { blob, card };
}

function paint(context: CanvasRenderingContext2D, op: CardOp, font: (size: number, weight: CardWeight) => string) {
  if (op.kind === "text") {
    context.font = font(op.size, op.weight);
    context.fillStyle = op.color;
    context.direction = op.direction;
    context.textAlign = op.align;
    context.textBaseline = "alphabetic";
    context.fillText(op.text, op.x, op.y);
    return;
  }
  if (op.kind === "rect") {
    context.fillStyle = op.color;
    context.fillRect(op.x, op.y, op.width, op.height);
    return;
  }
  if (op.kind === "receipt") {
    const teeth = Math.round(op.width / (op.tooth * 2));
    const step = op.width / teeth;
    const bottom = op.y + op.height;
    context.beginPath();
    context.moveTo(op.x, op.y);
    context.lineTo(op.x + op.width, op.y);
    context.lineTo(op.x + op.width, bottom - op.tooth);
    for (let index = 0; index < teeth; index++) {
      const right = op.x + op.width - index * step;
      context.lineTo(right - step / 2, bottom);
      context.lineTo(right - step, bottom - op.tooth);
    }
    context.closePath();
    context.fillStyle = op.fill;
    context.fill();
    context.lineWidth = 2;
    context.lineJoin = "round";
    context.strokeStyle = op.stroke;
    context.stroke();
    return;
  }
  // The mark, as in Mark.tsx, on a 24-unit grid.
  context.save();
  context.translate(op.x, op.y);
  context.scale(op.size / 24, op.size / 24);
  context.fillStyle = "#141414";
  context.fill(new Path2D(MARK_PATH));
  context.fillStyle = "#f4f3f1";
  context.fillRect(8, 6, 8, 1.6);
  context.fillRect(8, 9.4, 5, 1.6);
  context.fillStyle = "#1d5fbf";
  context.fillRect(8, 12.8, 8, 1.6);
  context.restore();
}

/** Share sheet where the device can share files (phones); a download everywhere else. Nothing is uploaded. */
async function deliver(blob: Blob, card: ShareCard): Promise<"shared" | "cancelled" | "saved"> {
  const file = new File([blob], card.fileName, { type: "image/png" });
  const data: ShareData = { files: [file], title: card.title, text: card.text };
  if (typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare(data)) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Anything else (the tap went stale, the sheet is blocked): the picture is still made, so save it.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = card.fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "saved";
}
