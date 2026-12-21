"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { countStart } from "@/lib/hero-week";
import { DEMO_CURRENCY } from "./Fragments";
import { Magnetic } from "./Magnetic";
import { useCountUp } from "./useCountUp";
import { useReducedMotion } from "./useReducedMotion";
import "./closing.css";

/** The sample café's real week, counted up once the figure is properly in view. */
function ClosingFigure({ lost }: { lost: number | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [inView, setInView] = useState(false);
  const reduced = useReducedMotion();
  // With reduced motion the final figure shows at once; otherwise it waits 10% below the real figure and counts up when seen.
  const start = lost === null ? 0 : countStart(lost);
  const shown = useCountUp(lost === null ? null : inView || reduced ? lost : start, 1800, start);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <p ref={ref} className="closing-figure">
        <span className="closing-figure-value" aria-hidden="true">
          <span className="closing-figure-unit">{DEMO_CURRENCY}</span>
          {/* Room for the final figure from the start, so nothing shifts while it counts. */}
          <span className="closing-figure-num" style={lost !== null ? { minWidth: `${money(lost).length}ch` } : undefined}>
            {shown !== null ? money(shown) : "—"}
          </span>
        </span>
        {lost !== null && (
          <span className="sr-only">
            {DEMO_CURRENCY} {money(lost)}
          </span>
        )}
      </p>
      <p className="closing-note">
        turned away in the last 7 days at Café Nour, our invented sample café. Yours starts counting the day you sign up.
      </p>
    </>
  );
}

export function ClosingDialog({ lost = null }: { lost?: number | null }) {
  const router = useRouter();
  const [name, setName] = useState("Corner Pharmacy");
  const [kind, setKind] = useState<"cafe" | "pharmacy">("pharmacy");
  const href = `/signup?shop=${encodeURIComponent(name)}&kind=${kind}`;
  return (
    <section className="closing" aria-labelledby="closing-title">
      <div className="closing-copy">
        <ClosingFigure lost={lost} />
        <h2 id="closing-title">Start counting today</h2>
        <p>Name your shop and you get its counter link and QR code straight away. Your first report fills in as the requests come.</p>
      </div>
      <form
        className="closing-dialog"
        data-ui
        onSubmit={(event) => {
          event.preventDefault();
          router.push(href);
        }}
      >
        <p className="dialog-title">Name your shop</p>
        <label className="sr-only" htmlFor="closing-name">
          Shop name
        </label>
        <input id="closing-name" className="input" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
        <div className="segmented" role="group" aria-label="Kind of shop">
          {(["cafe", "pharmacy"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)}>
              {option === "cafe" ? "Café" : "Pharmacy"}
            </button>
          ))}
        </div>
        <Magnetic>
          <button type="submit" className="button button-primary button-large">
            Create my shop
          </button>
        </Magnetic>
      </form>
    </section>
  );
}
