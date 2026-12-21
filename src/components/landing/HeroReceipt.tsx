"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties } from "react";
import { DEMO_COUNTER_CODE } from "@/lib/backend";
import { money } from "@/lib/format";
import { countStart, type HeroWeek } from "@/lib/hero-week";
import { DEMO_CURRENCY } from "./Fragments";
import { useCountUp } from "./useCountUp";
import "./receipt.css";

const ROWS = 4;

/**
 * The hero's receipt: the sample café's real week at first paint (rendered on the server), three ways of asking
 * settling into the one item they are, and a field that takes the visitor's own words to the counter.
 */
export function HeroReceipt({ week }: { week: HeroWeek | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [said, setSaid] = useState("");
  const total = useCountUp(week ? week.lost : null, 1400, week ? countStart(week.lost) : 0);
  const first = week?.rows[0];
  const rest = week?.rows.slice(1, ROWS) ?? [];
  const counter = `/c/${DEMO_COUNTER_CODE}`;

  return (
    <div className="receipt" data-ui>
      <p className="receipt-head">
        <span className="receipt-shop">Café Nour</span>
        <span>Sample café in Cairo · last 7 days</span>
      </p>

      {week ? (
        <div className="receipt-top">
          <p className="receipt-lead">
            Turned away <strong className="num">{week.asks}</strong> {week.asks === 1 ? "request" : "requests"} this week
          </p>
          <p className="receipt-total">
            <span aria-hidden="true">
              <span className="receipt-unit">{DEMO_CURRENCY}</span>{" "}
              <span className="num" style={{ minWidth: `${money(week.lost).length}ch` }}>
                {money(total ?? week.lost)}
              </span>
            </span>
            <span className="sr-only">
              {DEMO_CURRENCY} {money(week.lost)} in sales turned away
            </span>
          </p>
        </div>
      ) : (
        <div className="receipt-top" aria-busy="true">
          <p className="receipt-lead">Adding up the week…</p>
          <p className="receipt-total">
            <span className="receipt-unit">{DEMO_CURRENCY}</span> <span className="receipt-loading" />
          </p>
        </div>
      )}

      {first && week && (
        <div className="receipt-join">
          {week.words.length > 1 && (
            <>
              <p className="receipt-caption">{week.words.length} ways of asking, one item:</p>
              <ul className="receipt-chips">
                {week.words.map((word, index) => (
                  <li key={word} className="receipt-chip" style={{ "--i": index } as CSSProperties}>
                    “<bdi dir="auto">{word}</bdi>”
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="receipt-row receipt-first">
            <span className="receipt-name">
              {first.name_en}
              {first.name_ar && (
                <span className="receipt-ar" lang="ar" dir="rtl">
                  {first.name_ar}
                </span>
              )}
            </span>
            <span className="receipt-asks num">{first.asks} asks</span>
            <span className="receipt-lost num">{first.lost === null ? "no price" : `${DEMO_CURRENCY} ${money(first.lost)}`}</span>
          </p>
        </div>
      )}

      {rest.length > 0 && (
        <ol className="receipt-rows" start={2}>
          {rest.map((row) => (
            <li key={row.id} className="receipt-row">
              <span className="receipt-name">{row.name_en}</span>
              <span className="receipt-asks num">{row.asks} asks</span>
              <span className="receipt-lost num">{row.lost === null ? "no price" : `${DEMO_CURRENCY} ${money(row.lost)}`}</span>
            </li>
          ))}
        </ol>
      )}

      <form
        className="receipt-try"
        action={counter}
        method="get"
        onSubmit={(event) => {
          event.preventDefault();
          const words = said.trim().slice(0, 120);
          if (!words) {
            input.current?.focus();
            return;
          }
          router.push(`${counter}?said=${encodeURIComponent(words)}`);
        }}
      >
        <label htmlFor="hero-said" className="receipt-try-label">
          Be the customer. What did you ask for?
        </label>
        <div className="receipt-try-row">
          <input
            ref={input}
            id="hero-said"
            name="said"
            className="input receipt-input"
            placeholder="Type what a customer asked for…"
            value={said}
            maxLength={120}
            dir="auto"
            autoComplete="off"
            enterKeyHint="go"
            onChange={(event) => setSaid(event.target.value)}
          />
          <button type="submit" className="button button-primary">
            Try it
          </button>
        </div>
        <p className="receipt-try-hint">Opens the café&apos;s counter with your words filled in. Any language.</p>
      </form>
    </div>
  );
}
