"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import type { WeekReport } from "@/lib/report";
import { buildTickerQueue } from "@/lib/motion";
import { StockFragment, visibleLines } from "./Fragments";
import { useCountUp } from "./useCountUp";
import { useReducedMotion } from "./useReducedMotion";
import "./hero.css";

const ROWS = 5;

// The loop's beats, in ms. Every figure on screen stays put while it plays.
const FIRST_KEY_MS = 900; // the first spelling waits for the rows to settle
const NEXT_KEY_MS = 320; // an empty chip blinks its caret for a beat before typing
const KEY_MS = 45;
const HOLD_MS = 700;
const FLIGHT_MS = 650;
const PULSE_MS = 900;
const GAP_MS = 600;
const FLIGHT_EASE = "cubic-bezier(0.55, 0, 0.25, 1)";

type Heard = { said: string; itemId: string };
type Phase = "typing" | "hold" | "flight" | "pulse" | "gap";
type Step = { index: number; phase: Phase; typed: number };

/**
 * The hero's blue panel: a "Heard at the counter" ticker typing the real ways customers asked for
 * the visible items, each joining its row in the sample café's stock panel, whose total counts up
 * to the real figure. Decoration only for screen readers: they get the panel and its final total.
 */
export function HeroStage({ report }: { report: WeekReport | null }) {
  const total = useCountUp(report?.lost ?? null);
  const reduced = useReducedMotion();
  const tabHidden = useSyncExternalStore(subscribeVisibility, isTabHidden, () => false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);

  // Only the spellings the rows themselves show, so every flight lands on words already on screen.
  const lines = useMemo(() => visibleLines(report, ROWS), [report]);
  const queue = useMemo(
    () => buildTickerQueue(lines.map((line) => ({ itemId: line.item.id, saidAs: line.saidAs.slice(0, 3) }))),
    [lines],
  );
  const signature = queue.map((heard) => heard.itemId + "\u0000" + heard.said).join("|");

  // The pulse belongs to one run of the loop: new data remounts the loop and drops a stale pulse.
  const [pulse, setPulse] = useState<{ id: string; run: string } | null>(null);
  const onPulse = useCallback((id: string | null, run: string) => setPulse(id === null ? null : { id, run }), []);
  const pulseId = !reduced && pulse && pulse.run === signature ? pulse.id : null;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) setOnScreen(entry.isIntersecting);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const first = queue[0];
  const firstName = first ? lines.find((line) => line.item.id === first.itemId)?.item.name_en : undefined;

  return (
    <div className="hero-play" ref={rootRef}>
      {report && first ? (
        reduced ? (
          <div className="ticker is-static" aria-hidden="true">
            <span className="ticker-label">Heard at the counter</span>
            <span className="ticker-said">
              “<bdi>{first.said}</bdi>”{firstName ? <span className="ticker-joined"> → {firstName}</span> : null}
            </span>
          </div>
        ) : (
          <TickerLoop key={signature} run={signature} queue={queue} stageRef={rootRef} running={onScreen && !tabHidden} onPulse={onPulse} />
        )
      ) : null}
      <StockFragment report={report} rows={ROWS} total={total} pulseId={pulseId} />
    </div>
  );
}

// Memoised: the count-up re-renders the stage every frame, and the loop's props stay the same.
const TickerLoop = memo(function TickerLoop({
  run,
  queue,
  stageRef,
  running,
  onPulse,
}: {
  run: string;
  queue: Heard[];
  stageRef: RefObject<HTMLDivElement | null>;
  running: boolean;
  onPulse: (id: string | null, run: string) => void;
}) {
  const [step, setStep] = useState<Step>({ index: 0, phase: "typing", typed: 0 });
  const chipRef = useRef<HTMLSpanElement>(null);
  const { index, phase, typed } = step;
  const heard = queue[index % queue.length];
  const said = heard.said;
  const itemId = heard.itemId;
  // By grapheme-ish code point, so surrogate pairs never split mid-character.
  const glyphs = useMemo(() => Array.from(said), [said]);
  const count = queue.length;
  // Only the very first spelling waits for the rows to settle; later laps keep the short beat.
  const firstRun = useRef(true);

  // A loop that unmounts mid-pulse (new data, reduced motion) must not leave its row flashing.
  useEffect(() => () => onPulse(null, run), [onPulse, run]);

  useEffect(() => {
    if (!running) return;
    const next = (index + 1) % count;

    if (phase === "typing") {
      const wait = typed === 0 ? (firstRun.current ? FIRST_KEY_MS : NEXT_KEY_MS) : KEY_MS;
      const timer = window.setTimeout(() => {
        firstRun.current = false;
        const after = typed + 1;
        setStep({ index, phase: after >= glyphs.length ? "hold" : "typing", typed: after });
      }, wait);
      return () => window.clearTimeout(timer);
    }

    if (phase === "hold") {
      const timer = window.setTimeout(() => setStep({ index, phase: "flight", typed }), HOLD_MS);
      return () => window.clearTimeout(timer);
    }

    if (phase === "flight") {
      const chip = chipRef.current;
      const row = findRow(stageRef.current, itemId);
      const target = row?.querySelector<HTMLElement>(".fragment-said") ?? null;
      if (!chip || !target || typeof chip.animate !== "function") {
        // Nowhere to land (or no Web Animations): skip the flight and the pulse.
        const timer = window.setTimeout(() => setStep({ index, phase: "gap", typed: 0 }), 0);
        return () => window.clearTimeout(timer);
      }
      const from = chip.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const flight = chip.animate(
        [
          { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
          { transform: `translate(${dx * 0.55}px, ${dy * 0.55}px) scale(0.82)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0 },
        ],
        { duration: FLIGHT_MS, easing: FLIGHT_EASE, fill: "forwards" },
      );
      flight.onfinish = () => {
        onPulse(itemId, run);
        setStep({ index, phase: "pulse", typed: 0 });
      };
      return () => {
        flight.onfinish = null;
        flight.cancel();
      };
    }

    if (phase === "pulse") {
      const timer = window.setTimeout(() => {
        onPulse(null, run);
        setStep({ index, phase: "gap", typed: 0 });
      }, PULSE_MS);
      return () => window.clearTimeout(timer);
    }

    // gap
    const timer = window.setTimeout(() => setStep({ index: next, phase: "typing", typed: 0 }), GAP_MS);
    return () => window.clearTimeout(timer);
  }, [phase, index, typed, running, count, glyphs, itemId, onPulse, run, stageRef]);

  const idle = phase === "pulse" || phase === "gap";
  const showCaret = phase === "typing" || phase === "hold";
  const text = glyphs.slice(0, typed).join("");

  return (
    <div className="ticker" aria-hidden="true">
      <span className="ticker-label">Heard at the counter</span>
      <span ref={chipRef} className={`ticker-said${idle ? " is-idle" : ""}`}>
        “
        <bdi dir="auto">
          {text}
          {showCaret ? <span className="ticker-caret" /> : null}
        </bdi>
        ”
      </span>
    </div>
  );
});

function findRow(stage: HTMLElement | null, itemId: string): HTMLElement | null {
  if (!stage) return null;
  for (const row of stage.querySelectorAll<HTMLElement>("[data-item-id]")) {
    if (row.dataset.itemId === itemId) return row;
  }
  return null;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function isTabHidden(): boolean {
  return document.visibilityState === "hidden";
}
