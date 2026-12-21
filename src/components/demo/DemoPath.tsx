"use client";
import Link from "next/link";
import { useEffect } from "react";
import { DEMO_STEPS, nextStep, type DemoStep } from "@/lib/demo-path";
import { useLang } from "@/components/i18n/useLang";
import { markDemoStep, useDemoPath } from "./useDemoPath";
import "./demo-path.css";

const HREF: Record<DemoStep, string> = { asked: "/c/cafe-nour", grouped: "/c/cafe-nour", read: "/demo" };

const STRINGS = {
  en: {
    label: "Try the sample café in three steps",
    steps: { asked: "Be the customer", grouped: "See it grouped", read: "Read the owner's week" },
    done: "done",
    next: "next",
  },
  ar: {
    label: "جرّب المقهى التجريبي في ثلاث خطوات",
    steps: { asked: "كن الزبون", grouped: "شاهد كيف يُجمَع الطلب", read: "اقرأ تقرير المالك الأسبوعي" },
    done: "تمّت",
    next: "التالية",
  },
} as const;

/**
 * The sample café's guide: be the customer, see it grouped, read the owner's week. Each step ticks when done,
 * in this browser only. `here` marks the page it sits on; opening the owner's week ticks step 3.
 */
export function DemoPath({ here }: { here: "counter" | "week" }) {
  const steps = useDemoPath();
  const { lang } = useLang();
  const t = STRINGS[lang];
  const upNext = nextStep(steps);

  useEffect(() => {
    if (here === "week") markDemoStep("read");
  }, [here]);

  return (
    <nav className="demo-path" aria-label={t.label}>
      <ol className="demo-path-list">
        {DEMO_STEPS.map((step, index) => {
          const done = steps[step];
          const onThisPage = (here === "counter" && step !== "read") || (here === "week" && step === "read");
          const state = done ? "is-done" : step === upNext ? "is-next" : "";
          const body = (
            <>
              <span className="demo-path-mark num" aria-hidden="true">
                {done ? <Tick /> : index + 1}
              </span>
              <span className="demo-path-text">{t.steps[step]}</span>
              <span className="sr-only">{done ? ` (${t.done})` : step === upNext ? ` (${t.next})` : ""}</span>
            </>
          );
          return (
            <li key={step} className={`demo-path-step ${state}`}>
              {onThisPage ? (
                <span className="demo-path-link" aria-current={step === upNext ? "step" : undefined}>
                  {body}
                </span>
              ) : (
                <Link className="demo-path-link" href={HREF[step]}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path d="M2.5 6.5l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
