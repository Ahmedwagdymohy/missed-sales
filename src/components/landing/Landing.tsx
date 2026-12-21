"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { Mark } from "@/components/Mark";
import { findFuzzy, findKnownWord } from "@/lib/match";
import { money } from "@/lib/format";
import { DEMO_COUNTER_CODE, visitorTag } from "@/lib/backend";
import { groupingNote, type GroupedBy } from "@/lib/grouping-note";
import { useLang } from "@/components/i18n/useLang";
import { DEMO_CURRENCY } from "./Fragments";
import { HowItWorks } from "./HowItWorks";
import { ClosingDialog } from "./Closing";
import { Magnetic } from "./Magnetic";
import { HeroReceipt } from "./HeroReceipt";
import { heroWeek, type HeroWeek } from "@/lib/hero-week";
import { GroupingScene } from "./GroupingScene";
import { Marquee } from "./Marquee";
import { MARQUEE_ROWS } from "./asks";
import { useDemoWeek } from "./useDemoWeek";
import { useReveal } from "./useReveal";
import "./landing.css";

const EXAMPLES = ["كرواسون لوز", "croissant amande", "sin leche de avena", "抹茶"];

const QUESTIONS = [
  {
    q: "Do my staff need an account?",
    a: "No. They scan the QR code by the till once. Anyone with that link can add requests to your shop, and only you can see the totals.",
  },
  {
    q: "Does it understand my language?",
    a: "Staff can type in any language or script, with typos, or speak in one of eight languages. Words the shop has heard before and close spellings join their item at once, and a new shop can start with common requests already known in English, Arabic, Franco-Arabic, French and Spanish. When AI grouping is on, Amazon Bedrock also joins new words to the item they really mean. Anything left over, the owner can merge into the right item.",
  },
  {
    q: "What currency does it use?",
    a: "The one you pick when you set up your shop. Prices and totals are shown in it, to the cent where a price has cents.",
  },
  {
    q: "What does the AI actually do?",
    a: "When AI grouping is on and the counter hears a word it hasn't heard before, Amazon Bedrock decides whether it is one of your items or a new one, and suggests a name and a typical price. The word is then remembered, so it is never sent twice. When AI grouping is off, the counter still works: it uses words heard before and close spellings, and a new word becomes a new item the owner can merge. The sample café's owner page shows which one is running.",
  },
  {
    q: "Where do the prices come from?",
    a: "You set the price of each item. Until you do, an AI estimate is used where there is one, marked “est.”, and items without any price are counted but not added to the total.",
  },
  {
    q: "What if the internet drops?",
    a: "Requests are saved on the phone and sent when it's back online, as long as the counter page stays open.",
  },
] as const;

/** `initialWeek` is the sample café's week read on the server; null when that read failed, and the browser loads it. */
export function Landing({ initialWeek = null }: { initialWeek?: HeroWeek | null }) {
  const { items, report, reload } = useDemoWeek();
  const week = useMemo(() => initialWeek ?? (report ? heroWeek(report) : null), [initialWeek, report]);
  useReveal();

  return (
    <div className="landing">
      <nav className="site-nav" aria-label="Main">
        <Link className="brand" href="/">
          <Mark /> Missed Sales
        </Link>
        <div className="site-links">
          <a href="#how">How it works</a>
          <a href="#try">Try it</a>
          <a href="#pricing">Pricing</a>
          <a href="#questions">Questions</a>
          <Link href="/login">Sign in</Link>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-copy">
          <h1>
            <span className="hero-mask">
              <span className="hero-line">Count the sales</span>
            </span>{" "}
            <span className="hero-mask">
              <span className="hero-line">you never made</span>
            </span>
          </h1>
          <p className="hero-sentence hero-enter" style={{ "--i": 0 } as CSSProperties}>
            Your till records what you sold. Missed Sales records what customers asked for and didn&apos;t get, and tells you what it cost and what to stock first.
          </p>
          <div className="hero-actions hero-enter" style={{ "--i": 1 } as CSSProperties}>
            <Magnetic>
              <Link className="button button-primary button-large" href={`/c/${DEMO_COUNTER_CODE}`}>
                Try the sample café&apos;s counter
              </Link>
            </Magnetic>
            <Link className="text-link" href="/demo">
              Or open the owner&apos;s week
            </Link>
          </div>
        </div>
        <div className="hero-stage hero-stage-enter">
          <HeroReceipt week={week} />
        </div>
      </header>

      <HowItWorks report={report} />

      <GroupingScene />

      <TryIt items={items} onRecorded={reload} />

      <section className="world reveal" aria-labelledby="world-title">
        <div className="world-copy">
          <h2 id="world-title">Made for counters everywhere</h2>
          <p>
            The café, the pharmacy, the corner shop, the bakery, the kiosk. Customers ask in Arabic, Spanish, Hindi or Turkish, by brand name or with a typo. The till sees every sale and none of the asks, so the same request is turned away for weeks and nobody adds it up.
          </p>
        </div>
        <figure className="world-main shutter">
          <Image src="/pictures/shop-at-khan-el-khalili.jpg" width={1600} height={1066} alt="A shopkeeper sits among glass lamps at his shop in Khan el-Khalili, Cairo, at night" sizes="(max-width: 1000px) 100vw, 50vw" />
          <figcaption>A shop in Khan el-Khalili, Cairo — one counter of many</figcaption>
        </figure>
        <div className="world-marquee">
          <Marquee rows={MARQUEE_ROWS} />
        </div>
      </section>

      <Pricing />

      <Questions />

      <ClosingDialog lost={week?.lost ?? null} />

      <footer className="site-footer">
        <div className="tile tile-statement">
          <p className="tile-big">Every “sorry, we don&apos;t have it” is a sale that never reaches your books.</p>
          <p className="tile-small">Sample café and its requests are invented. Built on AWS Amplify.</p>
        </div>
        <nav className="tile tile-nav" aria-label="Footer">
          <Link href={`/c/${DEMO_COUNTER_CODE}`}>Sample counter</Link>
          <Link href="/demo">Owner&apos;s week</Link>
          <Link href="/signup">Set up your shop</Link>
          <Link href="/login">Sign in</Link>
        </nav>
        <div className="tile tile-credits">
          <p className="tile-small">Photograph, via Wikimedia Commons:</p>
          <p className="tile-small">
            <a href="https://commons.wikimedia.org/w/index.php?curid=76532186">“Shop at khan el khalili”</a> by Magoopic, CC BY-SA 4.0
          </p>
        </div>
        <div className="tile tile-word">
          <span>Missed Sales</span>
        </div>
        <Link className="tile tile-go" href="/signup">
          <span>Set up your shop</span>
          <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
            <path d="M8 40L40 8M16 8h24v24" fill="none" stroke="currentColor" strokeWidth="4" />
          </svg>
        </Link>
      </footer>
    </div>
  );
}

function TryIt({ items, onRecorded }: { items: ReturnType<typeof useDemoWeek>["items"]; onRecorded: () => void }) {
  const { lang } = useLang();
  const [said, setSaid] = useState("halib shofan");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [message, setMessage] = useState("");
  const [savedMatch, setSavedMatch] = useState<{ by: GroupedBy; aiOn: boolean } | null>(null);
  const match = useMemo(() => (items && said.trim() ? findKnownWord(items, said) ?? findFuzzy(items, said) : undefined), [items, said]);

  async function record() {
    setStatus("saving");
    try {
      const response = await fetch("/api/asks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: DEMO_COUNTER_CODE, said, via: "typed", visitor: visitorTag() }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus("failed");
        setMessage(body.message ?? "That request wasn't saved. Try again.");
        return;
      }
      setStatus("saved");
      setSavedMatch(body.matchedBy ? { by: body.matchedBy, aiOn: body.aiOn === true } : null);
      setMessage(`Recorded as ${body.item.name_en}. It is now in the sample café's week.`);
      onRecorded();
    } catch {
      setStatus("failed");
      setMessage("No connection. The request wasn't saved.");
    }
  }

  return (
    <section className="try reveal" id="try" aria-labelledby="try-title">
      <h2 id="try-title">Type what a customer asked for at Café Nour</h2>
      <label htmlFor="try-input" className="sr-only">
        What the customer asked for
      </label>
      <input
        id="try-input"
        className="try-input"
        data-ui
        value={said}
        maxLength={60}
        dir="auto"
        autoComplete="off"
        onChange={(event) => {
          setSaid(event.target.value);
          setStatus("idle");
          setSavedMatch(null);
        }}
      />
      <div className="try-answer" data-ui aria-live="polite">
        {!items ? (
          <p className="fragment-sub">Loading the café&apos;s items…</p>
        ) : !said.trim() ? (
          <p className="fragment-sub">Type anything a customer might ask for.</p>
        ) : match ? (
          <>
            <p className="try-item">
              → {match.name_en}
              {match.name_ar && (
                <span lang="ar" dir="rtl">
                  {match.name_ar}
                </span>
              )}
            </p>
            <p className="fragment-sub">
              Already on the list, known as {match.known_words.slice(0, 3).map((word) => `“${word}”`).join(", ")}.
              {match.price !== null ? ` Each ask costs ${DEMO_CURRENCY} ${money(match.price)}.` : ""}
            </p>
          </>
        ) : (
          <>
            <p className="try-item">→ Not one of the café&apos;s items yet</p>
            <p className="fragment-sub">
              Record it. When AI grouping is on, Amazon Bedrock joins it to the item it really is, in any language, or names a new one. When it is off, it starts a new item the owner can merge later.
            </p>
          </>
        )}
        <div className="try-actions">
          <button type="button" className="button button-primary" onClick={record} disabled={!said.trim() || status === "saving"}>
            {status === "saving" ? "Recording…" : "Record it"}
          </button>
          {status === "saved" && <Link href="/demo">See the owner&apos;s week</Link>}
        </div>
        {(status === "saved" || status === "failed") && (
          <p role={status === "failed" ? "alert" : undefined} className={status === "failed" ? "field-error" : "fragment-sub"}>
            {message}
            {status === "saved" && savedMatch && (
              <>
                {" "}
                <strong className="try-matched" dir={lang === "ar" ? "rtl" : "ltr"}>
                  {groupingNote(savedMatch.by, savedMatch.aiOn, lang)}
                </strong>
              </>
            )}
          </p>
        )}
      </div>
      <div className="try-examples">
        <span className="fragment-sub">Try</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className={`example${said === example ? " is-active" : ""}`}
            aria-pressed={said === example}
            onClick={() => {
              setSaid(example);
              setStatus("idle");
              setSavedMatch(null);
            }}
          >
            <bdi>{example}</bdi>
          </button>
        ))}
      </div>
    </section>
  );
}

function Pricing() {
  const rows = [
    ["Shops", "One", "Several, one owner"],
    ["Counter phones", "As many as you like", "As many as you like"],
    ["Requests", "Unlimited", "Unlimited"],
    ["Grouping in any language", "Included", "Included"],
    ["Weekly report and supplier list", "Included", "Per shop and across shops"],
  ] as const;
  return (
    <section className="pricing reveal" id="pricing" aria-labelledby="pricing-title">
      <table className="price-table">
        <caption className="sr-only">Plans compared</caption>
        <thead>
          <tr>
            <th scope="col">
              <h2 id="pricing-title">Pricing</h2>
            </th>
            <th scope="col" className="plan-free">
              <span className="plan-name">One shop</span>
              <span className="plan-price">
                Free <span className="plan-period">for good</span>
              </span>
            </th>
            <th scope="col">
              <span className="plan-name">Chains</span>
              <span className="plan-price">
                Later <span className="plan-period">not open yet</span>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, free, chain]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="plan-free">{free}</td>
              <td>{chain}</td>
            </tr>
          ))}
          <tr>
            <th scope="row" />
            <td className="plan-free">
              <Magnetic>
                <Link className="button button-primary button-large" href="/signup">
                  Set up your shop
                </Link>
              </Magnetic>
            </td>
            <td>
              <span className="muted">Not available yet</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

function Questions() {
  const [open, setOpen] = useState(0);
  return (
    <section className="faq reveal" id="questions" aria-labelledby="faq-title">
      <div className="faq-list">
        <h2 id="faq-title">Questions</h2>
        {QUESTIONS.map((item, index) => (
          <div key={item.q} className="faq-item">
            <button
              type="button"
              className={`faq-q${open === index ? " is-open" : ""}`}
              aria-expanded={open === index}
              aria-controls={`faq-a-${index}`}
              onClick={() => setOpen(index)}
              onMouseEnter={() => setOpen(index)}
              onFocus={() => setOpen(index)}
            >
              <span className="faq-dot" aria-hidden="true" />
              {item.q}
            </button>
            <p className="faq-a-inline" id={`faq-a-${index}`} hidden={open !== index}>
              {item.a}
            </p>
          </div>
        ))}
      </div>
      <div className="faq-pane" aria-hidden="true">
        <p key={open} className="faq-answer">
          {QUESTIONS[open].a}
        </p>
      </div>
    </section>
  );
}
