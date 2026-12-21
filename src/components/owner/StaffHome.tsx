"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { backend } from "@/lib/backend";
import { countOf, dateIn } from "@/lib/i18n";
import type { OwnerShop } from "@/lib/useOwner";
import { useLang } from "@/components/i18n/useLang";
import { REQUESTS, STAFF_STRINGS, fill } from "./strings";
import "./team.css";

type StaffAsk = { id: string; said: string; created_at: string; item_id: string | null };
type ItemName = { id: string; name_en: string | null; name_ar: string | null };
type Loaded = { asks: StaffAsk[]; names: Map<string, ItemName>; today: number; week: number };
type State = { status: "loading" } | { status: "error" } | { status: "ready"; data: Loaded };

const DAY_MS = 24 * 60 * 60 * 1000;
const ASK_LIMIT = 1000;

function noSubscribe() {
  return () => {};
}

/** A team member's own shift: the counter link and what they recorded. Row level security limits staff to their own requests; no money is shown. */
export function StaffHome({ shop, userId }: { shop: OwnerShop; userId: string }) {
  const { lang, dir } = useLang();
  const t = STAFF_STRINGS[lang];
  const [state, setState] = useState<State>({ status: "loading" });
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const counterPath = `/c/${shop.counter_code}`;

  const loadOnce = useCallback(async () => {
    const now = new Date();
    const since = new Date(now.getTime() - 7 * DAY_MS);
    const [asks, items] = await Promise.all([
      backend()
        .from("asks")
        .select("id, said, created_at, item_id")
        .eq("shop_id", shop.id)
        .eq("recorded_by", userId)
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false })
        .limit(ASK_LIMIT),
      backend().from("items").select("id, name_en, name_ar").eq("shop_id", shop.id),
    ]);
    if (asks.error || items.error) {
      setState({ status: "error" });
      return;
    }
    const rows = (asks.data ?? []) as StaffAsk[];
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const today = rows.filter((ask) => new Date(ask.created_at) >= midnight).length;
    const names = new Map<string, ItemName>(((items.data ?? []) as ItemName[]).map((item) => [item.id, item]));
    setState({ status: "ready", data: { asks: rows, names, today, week: rows.length } });
  }, [shop.id, userId]);
  /** loadOnce, but a thrown fetch shows the error state instead of loading forever. */
  const load = useCallback(async () => {
    try {
      await loadOnce();
    } catch {
      setState({ status: "error" });
    }
  }, [loadOnce]);

  useEffect(() => {
    // Next tick, so the first state update lands after mount rather than inside the effect.
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  function retry() {
    setState({ status: "loading" });
    load();
  }

  function itemName(ask: StaffAsk, names: Map<string, ItemName>): string | null {
    const item = ask.item_id ? names.get(ask.item_id) : undefined;
    if (!item) return null;
    return (lang === "ar" ? item.name_ar || item.name_en : item.name_en || item.name_ar) ?? null;
  }

  return (
    <div dir={dir} lang={lang}>
      <header className="title-row">
        <div>
          <h1>{t.title}</h1>
          <p className="finding">{t.lead}</p>
        </div>
      </header>
      <div className="team-stack">
        <section className="panel staff-hero" aria-labelledby="staff-counter-title">
          <h2 id="staff-counter-title" className="sr-only">
            {t.counterLink}
          </h2>
          <p className="staff-count" aria-live="polite">
            {state.status === "ready"
              ? fill(t.recorded, { today: countOf(lang, state.data.today, REQUESTS), week: countOf(lang, state.data.week, REQUESTS) })
              : state.status === "loading"
                ? t.loading
                : null}
          </p>
          <div className="staff-actions">
            <a className="button button-primary button-large" href={counterPath}>
              {t.openCounter}
            </a>
          </div>
          <p className="staff-counter-url">
            {t.counterLink}:{" "}
            <a href={counterPath} dir="ltr">
              {origin}
              {counterPath}
            </a>
          </p>
        </section>

        <section className="panel" aria-labelledby="staff-recent-title" aria-busy={state.status === "loading"}>
          <div className="panel-head">
            <h2 id="staff-recent-title">{t.recentTitle}</h2>
            {state.status === "ready" && (
              <button type="button" className="button button-text" onClick={retry}>
                {t.refresh}
              </button>
            )}
          </div>
          {state.status === "loading" && (
            <div className="team-loading" aria-label={t.loading}>
              <span style={{ width: "70%" }} />
              <span style={{ width: "55%" }} />
              <span style={{ width: "62%" }} />
            </div>
          )}
          {state.status === "error" && (
            <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
              <p role="alert" className="error-block">
                {t.error}
              </p>
              <button type="button" className="button" onClick={retry}>
                {t.retry}
              </button>
            </div>
          )}
          {state.status === "ready" &&
            (state.data.asks.length === 0 ? (
              <p className="muted">{t.empty}</p>
            ) : (
              <ul className="team-list">
                {state.data.asks.slice(0, 10).map((ask) => {
                  const name = itemName(ask, state.data.names);
                  return (
                    <li key={ask.id} className="team-row">
                      <div className="team-row-main">
                        <span className="team-row-name">
                          <bdi>{name ?? ask.said}</bdi>
                        </span>
                        <span className="staff-ask-said">{name ? <bdi>“{ask.said}”</bdi> : t.unmatched}</span>
                      </div>
                      <time className="staff-ask-time" dateTime={ask.created_at}>
                        {dateIn(lang, new Date(ask.created_at), { weekday: "short", hour: "numeric", minute: "2-digit" })}
                      </time>
                    </li>
                  );
                })}
              </ul>
            ))}
        </section>
      </div>
    </div>
  );
}
