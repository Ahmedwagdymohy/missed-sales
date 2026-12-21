"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import type { ItemLine, WeekReport } from "@/lib/report";
import { money } from "@/lib/format";
import { useCountUp } from "./useCountUp";
import { useReducedMotion } from "./useReducedMotion";

/** The sample café's currency. Real shops pick their own when they set up. */
export const DEMO_CURRENCY = "EGP";

/** The rows the stock panel shows: the first `rows` items anyone asked for this week. */
export function visibleLines(report: WeekReport | null, rows: number): ItemLine[] {
  return report?.lines.filter((line) => line.asks > 0).slice(0, rows) ?? [];
}

/**
 * The owner's "stock these first" panel, as the product draws it, with the sample café's live figures.
 * `total` replaces the shown figure (the hero's count-up); screen readers always get the real `report.lost`.
 * `pulseId` marks the row a heard word just joined.
 */
export function StockFragment({
  report,
  rows = 4,
  pulseId = null,
  total,
}: {
  report: WeekReport | null;
  rows?: number;
  pulseId?: string | null;
  total?: number | null;
}) {
  const lines = visibleLines(report, rows);
  const top = Math.max(1, ...lines.map((line) => line.lost ?? 0));
  const shown = report ? (total !== undefined && total !== null ? total : report.lost) : null;
  return (
    <div className="fragment stock-fragment" data-ui>
      <div className="fragment-head">
        <div>
          <p className="fragment-title">Café Nour, a sample café in Cairo · last 7 days</p>
          <p className="fragment-sub">Stock these first · lost = asks × price</p>
        </div>
        {report && shown !== null ? (
          // Room for the final figure from the start, so the header doesn't re-wrap as the count grows.
          <p className="fragment-total" style={{ minWidth: `${DEMO_CURRENCY.length + 1 + money(report.lost).length}ch` }}>
            <span aria-hidden="true">
              <span className="fragment-unit">{DEMO_CURRENCY}</span> {money(shown)}
            </span>
            <span className="sr-only">
              {DEMO_CURRENCY} {money(report.lost)}
            </span>
          </p>
        ) : (
          <p className="fragment-total">
            <span className="fragment-unit">{DEMO_CURRENCY}</span> —
          </p>
        )}
      </div>
      <ol className="fragment-rows">
        {report
          ? lines.map((line, index) => {
              const classes = [index === 0 ? "is-selected" : "", line.item.id === pulseId ? "is-hit" : ""].filter(Boolean).join(" ");
              return (
                <li key={line.item.id} data-item-id={line.item.id} className={classes || undefined} style={{ "--i": index } as CSSProperties}>
                  <span className="fragment-rank">{index + 1}</span>
                  <span className="fragment-name">
                    {line.item.name_en}
                    <span className="fragment-said">
                      {line.saidAs.slice(0, 3).map((said) => (
                        <span key={said}>
                          “<bdi>{said}</bdi>”
                        </span>
                      ))}
                    </span>
                    {line.lost !== null && <span className="fragment-bar" style={{ width: `${(line.lost / top) * 100}%` }} />}
                  </span>
                  <span className="fragment-asks">{line.asks}</span>
                  <span className="fragment-lost">{line.lost === null ? "—" : money(line.lost)}</span>
                </li>
              );
            })
          : Array.from({ length: rows }, (_, index) => (
              <li key={index} aria-hidden="true">
                <span className="fragment-rank">{index + 1}</span>
                <span className="fragment-loading" />
                <span />
                <span />
              </li>
            ))}
      </ol>
    </div>
  );
}

/**
 * Types `text` one grapheme at a time while `play` is true; otherwise shows it whole. Key it by `play`
 * so a remount resets it. State changes only in the timer callback; unmounting stops the typing.
 */
const noopSubscribe = () => () => {};

export function TypedText({ text, play, blank = false }: { text: string; play: boolean; blank?: boolean }) {
  const [glyphs] = useState(() => Array.from(text));
  const [shown, setShown] = useState(play || blank ? 0 : glyphs.length);

  useEffect(() => {
    if (!play) return;
    // A short beat with only the caret blinking, then one glyph per tick.
    const pause = 3;
    let tick = 0;
    const id = setInterval(() => {
      tick += 1;
      const next = Math.min(glyphs.length, Math.max(0, tick - pause));
      setShown(next);
      if (next >= glyphs.length) clearInterval(id);
    }, 70);
    return () => clearInterval(id);
  }, [play, glyphs]);

  return (
    <>
      <span aria-hidden="true">{glyphs.slice(0, shown).join("")}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}

const HEARD = ["oat milk", "oat latte", "halib shofan"] as const;
const TYPED = "حليب شوفان";

/**
 * The counter page's input, in one of three states for the "how it works" stage.
 * `typing` plays the field's typing (state 0 only); `weekSeen` lets the week's total count up, once.
 */
export function CounterFragment({
  state,
  typing = false,
  waiting = false,
  weekSeen = state === 2,
  report,
}: {
  state: 0 | 1 | 2;
  typing?: boolean;
  /** No step reached yet: the field waits empty (after hydration) for its first typing. */
  waiting?: boolean;
  weekSeen?: boolean;
  report: WeekReport | null;
}) {
  const reduced = useReducedMotion();
  const play = typing && !reduced;
  // Before its step is first reached, the hydrated field waits empty, so the typing starts from nothing instead of
  // erasing a finished word. The server render (and no JS) still shows it whole.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const blank = waiting && hydrated && !reduced;
  const oat = report?.lines.find((line) => line.item.name_en === "Oat milk latte");
  const first = report?.stockFirst[0];
  const total = report?.lost ?? null;
  const counted = useCountUp(weekSeen || reduced ? total : null);
  return (
    <div className="fragment counter-fragment" data-ui>
      <p className="fragment-title">What did they ask for?</p>
      <div className="fragment-field">
        <span className="fragment-input" dir="rtl" lang="ar">
          {state === 0 && <TypedText key={play ? "play" : blank ? "blank" : "still"} text={TYPED} play={play} blank={blank} />}
          {state === 0 && <span className="fragment-caret" />}
        </span>
        <span className="fragment-mic">Say it</span>
      </div>
      {/* Remounts when it flips to "Recorded", which replays the press. */}
      <span key={state === 0 ? "record" : "recorded"} className={`fragment-record${state === 0 ? "" : " is-done"}`}>
        {state === 0 ? "Record" : "Recorded"}
      </span>
      <div className={`fragment-result${state >= 1 ? " is-on" : ""}`}>
        <p>
          <strong>Oat milk latte</strong> <span lang="ar">لاتيه بحليب الشوفان</span>
        </p>
        <p className="sr-only">
          Joined to the words heard before: “{HEARD[0]}”, “{HEARD[1]}” and “{HEARD[2]}”.
        </p>
        <div className="how-joined" aria-hidden="true">
          <span className="fragment-sub">Joined to the words heard before</span>
          <span className="how-chips">
            {HEARD.map((word, index) => (
              <span key={word} className="how-chip" style={{ "--i": index } as CSSProperties}>
                {word}
              </span>
            ))}
          </span>
        </div>
        <p className="fragment-sub">Asked for {oat ? oat.asks + 1 : "—"} times this week.</p>
      </div>
      <div className={`fragment-week${state === 2 ? " is-on" : ""}`}>
        <p className="fragment-sub">Sunday, on the owner&apos;s phone</p>
        <p className="fragment-big">
          <span aria-hidden={report ? "true" : undefined}>
            <span className="fragment-unit">{DEMO_CURRENCY}</span>{" "}
            <span className="how-week-total" style={report ? { minWidth: `${money(report.lost).length}ch` } : undefined}>
              {report && counted !== null ? money(counted) : "—"}
            </span>
          </span>
          {report && (
            <span className="sr-only">
              {DEMO_CURRENCY} {money(report.lost)}
            </span>
          )}{" "}
          <span className="fragment-sub">lost this week</span>
        </p>
        <p>{first ? `Stock ${first.item.name_en.toLowerCase()} first: ${first.asks} asks, ${DEMO_CURRENCY} ${money(first.lost ?? 0)}.` : "Adding up the week…"}</p>
      </div>
    </div>
  );
}
