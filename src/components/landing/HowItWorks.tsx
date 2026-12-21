"use client";
import { useEffect, useRef, useState } from "react";
import type { WeekReport } from "@/lib/report";
import { CounterFragment } from "./Fragments";
import "./how.css";

const STEPS = [
  {
    line: "A customer asks. You don't have it.",
    more: "Staff type it on the counter page in any language, or say it in one of eight. No account and no training.",
  },
  {
    line: "Then it joins the others.",
    more: "“almond croissant”, “كرواسون لوز” and “croissant amande” become one item. Words heard before and close spellings join at once, at no cost. When AI grouping is on, a new word goes to Amazon Bedrock once.",
  },
  {
    line: "On Sunday, you see the bill.",
    more: "What was turned away this week, in money, most costly first, with a supplier list ready to send on WhatsApp.",
  },
] as const;

type Step = 0 | 1 | 2;

export function HowItWorks({ report }: { report: WeekReport | null }) {
  // Null until a step has actually been seen, so the server render and first paint show the final text.
  const [active, setActive] = useState<Step | null>(null);
  // The week figure counts up once, the first time its step is reached; after that it stays settled.
  const [weekSeen, setWeekSeen] = useState(false);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const step = Number((entry.target as HTMLElement).dataset.step) as Step;
          setActive(step);
          if (step === 2) setWeekSeen(true);
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((element) => element && observer.observe(element));
    return () => observer.disconnect();
  }, []);

  // Scroll-linked progress: one passive listener, coalesced to a frame, written as a CSS variable (no React state).
  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;
    let frame = 0;
    const write = () => {
      frame = 0;
      const rect = track.getBoundingClientRect();
      const raw = rect.height > 0 ? (window.innerHeight * 0.5 - rect.top) / rect.height : 0;
      const progress = Math.min(1, Math.max(0, raw));
      section.style.setProperty("--how-p", progress.toFixed(4));
      // A dot is reached when the fill's edge (the viewport's middle) passes its centre, so the two always agree.
      const middle = window.innerHeight * 0.5;
      section.querySelectorAll<HTMLElement>(".how-dot").forEach((dot) => {
        const box = dot.getBoundingClientRect();
        dot.classList.toggle("is-reached", box.height > 0 && box.top + box.height / 2 <= middle);
      });
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(write);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section className="how" id="how" aria-labelledby="how-title" ref={sectionRef}>
      <div className="how-steps">
        <h2 id="how-title">How it works</h2>
        <div className="how-track" ref={trackRef}>
          <span className="how-rail" aria-hidden="true">
            <span className="how-rail-fill" />
          </span>
          {STEPS.map((step, index) => (
            <div
              key={step.line}
              className={`how-step${active === index ? " is-active" : ""}`}
              data-step={index}
              ref={(element) => {
                refs.current[index] = element;
              }}
            >
              <p className="how-line">
                <span className="how-dot" aria-hidden="true" />
                {step.line}
              </p>
              <p className="how-more">{step.more}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="how-stage">
        <span className="how-bar" aria-hidden="true">
          <span className="how-bar-fill" />
        </span>
        <CounterFragment state={active ?? 0} typing={active === 0} waiting={active === null} weekSeen={weekSeen} report={report} />
      </div>
    </section>
  );
}
