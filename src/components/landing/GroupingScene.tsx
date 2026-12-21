"use client";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { chipProgress, sceneProgress, scatterAll, smooth } from "@/lib/scene";
import { COLLAPSE_GROUPS, type Ask } from "./asks";
import { useReducedMotion } from "./useReducedMotion";
import "./grouping.css";

type ChipVars = CSSProperties & Record<`--${string}`, string | number>;
type Chip = { ask: Ask; group: number; slot: number };

/** The chips in stagger order: the first ask of every group, then the second, so the three cards fill together. */
const CHIPS: readonly Chip[] = (() => {
  const chips: Chip[] = [];
  const depth = Math.max(0, ...COLLAPSE_GROUPS.map((group) => group.asks.length));
  for (let slot = 0; slot < depth; slot++) {
    COLLAPSE_GROUPS.forEach((group, index) => {
      const ask = group.asks[slot];
      if (ask) chips.push({ ask, group: index, slot });
    });
  }
  return chips;
})();

const START = scatterAll(CHIPS.length);
const FINAL_COUNTS: readonly number[] = COLLAPSE_GROUPS.map((group) => group.asks.length);
const LIVE_VARS = ["--cp", "--dx", "--dy", "--s1"] as const;

function asksLabel(n: number): string {
  return n === 1 ? "ask" : "asks";
}

/** The element's layout offset (transforms ignored) inside `ancestor`, which must be on its offsetParent chain. */
function offsetWithin(element: HTMLElement, ancestor: HTMLElement): { left: number; top: number } {
  let left = 0;
  let top = 0;
  let node: HTMLElement = element;
  while (node !== ancestor) {
    left += node.offsetLeft;
    top += node.offsetTop;
    const parent = node.offsetParent;
    if (!(parent instanceof HTMLElement)) break;
    if (parent !== ancestor) {
      left += parent.clientLeft;
      top += parent.clientTop;
    }
    node = parent;
  }
  return { left, top };
}

/**
 * "However they say it, it's one item": twelve asks scattered over the stage collapse into three item cards as
 * the visitor scrolls. Without JavaScript or with reduced motion, the cards show already grouped.
 */
export function GroupingScene() {
  const reduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastCounts = useRef<readonly number[]>(FINAL_COUNTS);
  const [counts, setCounts] = useState<readonly number[]>(FINAL_COUNTS);

  useEffect(() => {
    if (reduced) return;
    // The pinned scene needs room for the header, the field and the cards. On short screens (landscape phones,
    // heavy zoom) it stays in its static, grouped layout instead of clipping its own ending.
    if (window.innerHeight < (window.innerWidth > 720 ? 680 : 560)) return;
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const chips = Array.from(stage.querySelectorAll<HTMLElement>(".grouping-chip"));
    const slots = chips.map((chip) => stage.querySelector<HTMLElement>(`[data-slot="${chip.dataset.target ?? ""}"]`));
    const cards = Array.from(stage.querySelectorAll<HTMLElement>(".grouping-card"));
    const lastCp = chips.map(() => -1);
    let frame = 0;
    let needsMeasure = true;
    let alive = true;

    section.classList.add("is-live");

    // End offsets: from each chip's untransformed centre (its left/top anchor, given the base -50% translate)
    // to its slot's centre, in px. Offsets ignore transforms, so the live --cp never skews the measure.
    const measure = () => {
      chips.forEach((chip, i) => {
        const slot = slots[i];
        if (!slot) return;
        const from = offsetWithin(chip, stage);
        const to = offsetWithin(slot, stage);
        const dx = to.left + slot.offsetWidth / 2 - from.left;
        const dy = to.top + slot.offsetHeight / 2 - from.top;
        const width = chip.offsetWidth;
        const height = chip.offsetHeight;
        const fit = Math.min(
          0.8,
          width > 0 ? (slot.offsetWidth - 4) / width : 0.8,
          height > 0 ? slot.offsetHeight / height : 0.8,
        );
        chip.style.setProperty("--dx", `${dx.toFixed(1)}px`);
        chip.style.setProperty("--dy", `${dy.toFixed(1)}px`);
        chip.style.setProperty("--s1", Math.max(0.4, fit).toFixed(3));
      });
    };

    const tick = () => {
      const p = sceneProgress(section.getBoundingClientRect().top, section.offsetHeight, stage.offsetHeight);
      const next = COLLAPSE_GROUPS.map(() => 0);
      chips.forEach((chip, i) => {
        const raw = chipProgress(p, i, chips.length);
        if (raw >= 1) next[Number(chip.dataset.group)] += 1;
        const cp = Math.round(smooth(raw) * 1000) / 1000;
        if (cp !== lastCp[i]) {
          lastCp[i] = cp;
          chip.style.setProperty("--cp", String(cp));
        }
      });
      if (next.some((n, g) => n !== lastCounts.current[g])) {
        lastCounts.current = next;
        setCounts(next);
      }
    };

    const run = () => {
      frame = 0;
      if (!alive) return;
      if (needsMeasure) {
        needsMeasure = false;
        measure();
      }
      tick();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(run);
    };
    const remeasure = () => {
      needsMeasure = true;
      schedule();
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(remeasure);
    if (observer) {
      observer.observe(stage);
      cards.forEach((card) => observer.observe(card));
      chips.forEach((chip) => observer.observe(chip));
    }
    document.fonts?.ready.then(() => {
      if (alive) remeasure();
    });
    schedule();

    return () => {
      alive = false;
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      observer?.disconnect();
      section.classList.remove("is-live");
      chips.forEach((chip) => LIVE_VARS.forEach((name) => chip.style.removeProperty(name)));
    };
  }, [reduced]);

  const shown = reduced ? FINAL_COUNTS : counts;

  return (
    <section ref={sectionRef} className="grouping" id="grouping" aria-labelledby="grouping-title">
      <div ref={stageRef} className="grouping-stage">
        <header className="grouping-head">
          <h2 id="grouping-title">However they say it, it&rsquo;s one item</h2>
          <p className="grouping-copy">
            Twelve ways of asking, three things to stock. Words heard before and close spellings group at once. When AI
            grouping is on, a new word goes to Amazon Bedrock once.
          </p>
        </header>

        <ul className="sr-only">
          {COLLAPSE_GROUPS.map((group) => (
            <li key={group.item}>
              {group.item}:{" "}
              {group.asks.map((ask, i) => (
                <Fragment key={ask.said}>
                  {i > 0 ? ", " : null}
                  <bdi lang={ask.lang}>{ask.said}</bdi>
                </Fragment>
              ))}
            </li>
          ))}
        </ul>

        <div className="grouping-visual" aria-hidden="true">
          <div className="grouping-field">
            {CHIPS.map((chip, i) => {
              const start = START[i];
              const style: ChipVars = { "--x0": start.x, "--y0": start.y, "--r0": start.r };
              return (
                <span
                  key={`${chip.group}-${chip.slot}`}
                  className="grouping-chip"
                  data-group={chip.group}
                  data-target={`${chip.group}-${chip.slot}`}
                  style={style}
                >
                  <bdi lang={chip.ask.lang}>{chip.ask.said}</bdi>
                </span>
              );
            })}
          </div>

          <div className="grouping-cards">
            {COLLAPSE_GROUPS.map((group, g) => {
              const n = shown[g] ?? 0;
              const total = group.asks.length;
              const fill: CSSProperties = { transform: `scaleX(${total > 0 ? n / total : 0})` };
              return (
                <div key={group.item} className={n >= total ? "grouping-card is-full" : "grouping-card"}>
                  <div className="grouping-card-head">
                    <span className="grouping-card-item">{group.item}</span>
                    <span className="grouping-count">
                      <span className="grouping-count-n">{n}</span> {asksLabel(n)}
                    </span>
                  </div>
                  <span className="grouping-meter">
                    <span style={fill} />
                  </span>
                  <ul className="grouping-slots">
                    {group.asks.map((ask, s) => (
                      <li key={ask.said} className="grouping-slot" data-slot={`${g}-${s}`}>
                        <bdi lang={ask.lang} className="grouping-slot-said">
                          {ask.said}
                        </bdi>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
