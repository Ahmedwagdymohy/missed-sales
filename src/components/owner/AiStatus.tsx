"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./strings";

type State = "checking" | "on" | "off";

/** Says whether AI grouping works right now, from GET /api/status. No answer counts as off. */
export function AiStatus() {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store", signal: AbortSignal.timeout(8000) })
      .then((response) => (response.ok ? response.json() : { aiOn: false }))
      .then((body: { aiOn?: unknown }) => active && setState(body.aiOn === true ? "on" : "off"))
      .catch(() => active && setState("off"));
    return () => {
      active = false;
    };
  }, []);

  return (
    <p className="ai-status" role="status">
      <span className={`pill ai-status-chip is-${state}`}>{t.aiStatus[state]}</span>
      {state !== "checking" && <span className="sub">{t.aiStatusHelp[state]}</span>}
    </p>
  );
}
