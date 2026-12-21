"use client";
import { useEffect, useState } from "react";
import type { Ask } from "./asks";
import "./marquee.css";

/** The writing system of a BCP 47 tag, for font and optical size. CJK, Thai and Devanagari use system fonts. */
type Script = "arabic" | "devanagari" | "japanese" | "chinese" | "korean" | "thai" | "latin";

function scriptOf(lang: string): Script {
  const base = lang.toLowerCase().split("-")[0];
  switch (base) {
    case "ar":
    case "fa":
    case "ur":
      return "arabic";
    case "hi":
    case "mr":
    case "ne":
      return "devanagari";
    case "ja":
      return "japanese";
    case "zh":
      return "chinese";
    case "ko":
      return "korean";
    case "th":
      return "thai";
    default:
      return "latin";
  }
}

function Arrow() {
  return (
    <svg className="marquee-arrow" viewBox="0 0 28 10" width="28" height="10" aria-hidden="true" focusable="false">
      <path d="M0 5h26M22 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

type ChipProps = {
  ask: Ask;
  selected: boolean;
  /** The duplicate copy: hidden from assistive tech and the tab order, but still clickable. */
  duplicate: boolean;
  onToggle: () => void;
};

function Chip({ ask, selected, duplicate, onToggle }: ChipProps) {
  return (
    <button
      type="button"
      className={`marquee-chip marquee-script-${scriptOf(ask.lang)}${selected ? " is-selected" : ""}`}
      tabIndex={duplicate ? -1 : undefined}
      onClick={onToggle}
    >
      <span className="marquee-lang" aria-hidden="true">
        {ask.language}
      </span>
      <bdi className="marquee-said" lang={ask.lang}>
        {ask.said}
      </bdi>
      <span className="sr-only">
        , {ask.language}: grouped as {ask.item}
      </span>
      <span className="marquee-item-to" aria-hidden="true">
        <Arrow />
        <span className="marquee-item">{ask.item}</span>
      </span>
    </button>
  );
}

/**
 * Two endless rows of asks in their own scripts, moving in opposite directions. Hover, keyboard focus or a tap
 * on an ask reveals the item it is grouped into and pauses its row. A Pause toggle stops both rows (WCAG 2.2.2).
 * Reduced motion is handled in CSS: a static wrapping grid, one copy, every item shown.
 */
export function Marquee({ rows }: { rows: readonly (readonly Ask[])[] }) {
  /** The revealed chip, keyed "row:index" so both copies of it draw the selection. */
  const [selected, setSelected] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  // While a chip is selected, a tap elsewhere or Escape clears it. State is only set inside the listeners.
  useEffect(() => {
    if (selected === null) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".marquee-chip")) return;
      setSelected(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [selected]);

  const toggle = (key: string) => setSelected((current) => (current === key ? null : key));

  return (
    <div role="region" aria-label="What counters hear, around the world" className={`marquee${paused ? " is-paused" : ""}`}>
      <div className="marquee-head">
        <p className="marquee-hint">
          <span className="marquee-hint-hover">Hover over an ask</span>
          <span className="marquee-hint-touch">Tap an ask</span> to see the item it becomes.
        </p>
        <button type="button" className="marquee-toggle" onClick={() => setPaused((p) => !p)}>
          <svg className="marquee-toggle-icon" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
            {paused ? (
              <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
            ) : (
              <path d="M3 1.5h2v9H3zM7 1.5h2v9H7z" fill="currentColor" />
            )}
          </svg>
          {paused ? "Play" : "Pause"}
        </button>
      </div>

      {rows.map((row, r) => {
        const rowSelected = selected !== null && selected.startsWith(`${r}:`);
        return (
          <div
            key={r}
            className={`marquee-row marquee-row-${r % 2 === 0 ? "forward" : "reverse"}${rowSelected ? " has-selected" : ""}`}
            onBlur={(event) => {
              // Focus left the row: drop its selection and undo any scroll the browser did to show a focused chip.
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
              event.currentTarget.scrollLeft = 0;
              if (rowSelected && event.relatedTarget !== null) setSelected(null);
            }}
          >
            <div className="marquee-track">
              {[false, true].map((duplicate) => (
                <div key={duplicate ? "copy" : "set"} className={`marquee-set${duplicate ? " marquee-copy" : ""}`} aria-hidden={duplicate ? "true" : undefined}>
                  {row.map((ask, i) => {
                    const key = `${r}:${i}`;
                    return <Chip key={key} ask={ask} selected={selected === key} duplicate={duplicate} onToggle={() => toggle(key)} />;
                  })}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
