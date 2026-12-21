"use client";
import { useEffect, useMemo, useState } from "react";
import { briefingFacts, briefingIsGrounded, templateBriefing, type Briefing as BriefingText } from "@/lib/briefing";
import type { WeekReport } from "@/lib/report";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./strings";

type Key = "stock" | "rising" | "quiet";
type Fetched = { key: string; names: string; briefing: BriefingText };
type Facts = ReturnType<typeof briefingFacts>;

/** The three rows, in order. Their labels come from STRINGS; the sentences follow the interface language. */
const ROWS: Key[] = ["stock", "rising", "quiet"];

/** Three plain sentences about the week. The template shows at once; a checked AI wording may replace it. */
export function Briefing({ report, currency, footer }: { report: WeekReport; currency: string; footer?: React.ReactNode }) {
  const facts = useMemo(() => briefingFacts(report, currency), [report, currency]);
  const key = useMemo(() => JSON.stringify(facts), [facts]);
  const { lang, dir } = useLang();
  const template = useMemo(() => templateBriefing(facts, lang), [facts, lang]);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const t = STRINGS[lang].briefing;

  useEffect(() => {
    if (lang !== "en") return;
    const controller = new AbortController();
    fetch("/api/briefing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: `{"facts":${key}}`,
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        const briefing = readBriefing(body, JSON.parse(key) as Facts);
        if (briefing) setFetched({ key, names: namesOf(JSON.parse(key) as Facts), briefing });
      })
      .catch(() => {
        // AbortError or any network failure: the template stays.
      });
    return () => controller.abort();
  }, [key, lang]);

  // A new ask changes the facts every few seconds. While the next wording is on its way, the last one stays if it
  // names the same items and every number in it still holds, so the text doesn't flicker back to the template.
  const ai =
    lang === "en" &&
    fetched &&
    fetched.briefing.source === "ai" &&
    (fetched.key === key || (fetched.names === namesOf(facts) && briefingIsGrounded(fetched.briefing, facts)))
      ? fetched.briefing
      : null;
  const shown = ai ?? template;

  return (
    <section className="panel briefing" aria-labelledby="briefing-title">
      <div className="panel-head">
        <h2 id="briefing-title">{t.title}</h2>
        {t.englishNote && <span className="panel-meta briefing-note">{t.englishNote}</span>}
      </div>
      <ol className="briefing-list">
        {ROWS.map((row) => (
          <li key={row} className="briefing-row">
            <span className="briefing-label">{t[row]}</span>
            <p key={shown.source} className={`briefing-text${ai ? " is-fresh" : ""}`} dir={dir} lang={lang}>
              <bdi>{shown[row]}</bdi>
            </p>
          </li>
        ))}
      </ol>
      <div className="briefing-foot">
        <p className="briefing-source">{ai ? t.sourceAi : t.sourceTemplate}</p>
        {footer}
      </div>
    </section>
  );
}

/** Accept an AI reply only if each sentence is a short string and uses only that row's numbers. */
function readBriefing(body: unknown, facts: Facts): BriefingText | null {
  if (!body || typeof body !== "object") return null;
  const value = (body as { briefing?: unknown }).briefing;
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.source !== "ai") return null;
  const texts = ROWS.map((row) => candidate[row]);
  if (!texts.every((text) => typeof text === "string" && text.length > 0 && text.length <= 260)) return null;
  const briefing: BriefingText = {
    stock: candidate.stock as string,
    rising: candidate.rising as string,
    quiet: candidate.quiet as string,
    source: "ai",
  };
  return briefingIsGrounded(briefing, facts) ? briefing : null;
}

function namesOf(facts: Facts): string {
  return JSON.stringify([facts.stock?.name ?? null, facts.rising?.name ?? null, facts.quiet?.name ?? null]);
}
