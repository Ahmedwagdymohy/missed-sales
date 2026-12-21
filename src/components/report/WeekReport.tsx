"use client";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { backend, visitorTag } from "@/lib/backend";
import { buildWeekReport, monthlyProjection, profitRange, reportToCsv, type ItemLine, type ReportAsk, type ReportItem } from "@/lib/report";
import { backInDemand, recoveredMonthly, stockProof } from "@/lib/proof";
import { sundayReminderIcs } from "@/lib/reminder";
import { mergeLines, mergeTargets, type Merge } from "@/lib/merge";
import { can, type ShopRole } from "@/lib/team";
import { money } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";
import { Briefing } from "./Briefing";
import { DayChart } from "./DayChart";
import { ProofPanel, type ProofEntry } from "./ProofPanel";
import { ShareWeekButton } from "./ShareWeekButton";
import { StockList, type StockedInfo } from "./StockList";
import { SupplierDialog } from "./SupplierDialog";
import { MergeDialog } from "./MergeDialog";
import { MergeToast } from "./MergeToast";
import { type ShownCallback } from "./CallbackList";
import { callbacksByItem, type Callback } from "@/lib/callback";
import { isLang } from "@/lib/i18n";
import { useDemoCallbacks, removeDemoCallback } from "@/components/demo/useDemoCallbacks";
import { STRINGS, itemName } from "./strings";
import { STRINGS as STOCK_STRINGS } from "./stock-strings";
import "./report.css";

export type ReportShop = { id: string; name: string; area: string | null; currency: string; counterCode: string; isDemo: boolean };

/** The asks behind the before-and-after figures for stocked items. */
type ProofAsk = { item_id: string; created_at: string; matched_by: string | null };
type ProofLoad = { ok: true; ids: ReadonlySet<string>; rows: ProofAsk[]; truncated: boolean } | { ok: false };

type Loaded = { items: ReportItem[]; asks: ReportAsk[]; proof: ProofLoad | null; callbacks: Callback[]; at: Date };

/** A changed callback not (yet) in the loaded rows: the demo's in-memory ticks, or a real change in flight. */
type CallbackChange = { told_at: string | null; came_back_at: string | null } | "removed";

/** shop_callbacks rows, checked. Anything malformed is skipped; a failed read means no callbacks shown. */
function readCallbacks(rows: unknown): Callback[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): Callback[] => {
    if (!row || typeof row !== "object") return [];
    const r = row as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.item_id !== "string" || typeof r.phone !== "string" || typeof r.created_at !== "string") return [];
    return [{
      id: r.id,
      item_id: r.item_id,
      phone: r.phone,
      lang: isLang(r.lang) ? r.lang : "en",
      created_at: r.created_at,
      told_at: typeof r.told_at === "string" ? r.told_at : null,
      came_back_at: typeof r.came_back_at === "string" ? r.came_back_at : null,
    }];
  });
}

const POLL_MS = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** This week plus the 4 weeks before it, which the rising and new badges compare against. */
const HISTORY_DAYS = 36;
const ASK_LIMIT = 5000;
/** The before window stockProof compares against, and the most proof rows read at once. */
const PROOF_BEFORE_DAYS = 28;
const PROOF_LIMIT = 5000;
const MARGIN_OPTIONS = [0.25, 0.35, 0.5, 1] as const;

/** The owner's week. Staff never see money: they get a line and the counter link instead. */
export function WeekReport({ shop, role }: { shop: ReportShop; role: ShopRole | "demo" }) {
  if (role === "staff") return <StaffNote shop={shop} />;
  return <WeekBody shop={shop} role={role} />;
}

/** A guard: OwnerWeek sends staff to StaffHome, but if WeekReport is ever given role "staff" it shows no money. */
function StaffNote({ shop }: { shop: ReportShop }) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  return (
    <section className="panel onboarding-panel">
      <p className="onboarding-body">{t.staffOnly}</p>
      <div className="onboarding-actions">
        <a className="button button-primary" href={`/c/${shop.counterCode}`}>
          {t.openCounter}
        </a>
      </div>
    </section>
  );
}

function withEntry(map: ReadonlyMap<string, string | null>, id: string, value: string | null): Map<string, string | null> {
  const next = new Map(map);
  next.set(id, value);
  return next;
}

/** Drops an override, but only if it still holds the value this toggle set (a later toggle wins). */
function withoutEntry(map: ReadonlyMap<string, string | null>, id: string, expected?: string | null): ReadonlyMap<string, string | null> {
  if (!map.has(id)) return map;
  if (expected !== undefined && map.get(id) !== expected) return map;
  const next = new Map(map);
  next.delete(id);
  return next;
}

function WeekBody({ shop, role }: { shop: ReportShop; role: "owner" | "manager" | "demo" }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);
  /** "Reorder" on a stocked item asked for again: the supplier list opens with it first. */
  const [reorderId, setReorderId] = useState<string | null>(null);
  const [reminderNote, setReminderNote] = useState<"saved" | "failed" | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [margin, setMargin] = useState<number>(0.35);
  /** Stocked marks not (yet) in the loaded rows: the demo's in-memory toggles, or a real toggle in flight. */
  const [stockOverrides, setStockOverrides] = useState<ReadonlyMap<string, string | null>>(() => new Map());
  const [stockFailed, setStockFailed] = useState(false);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, { price: number | null; price_source: "owner" | "none" }>>({});
  /** The sample café's merges, in memory only: each visitor sees their own. Real shops merge in the database. */
  const [demoMerges, setDemoMerges] = useState<readonly Merge[]>([]);
  const [mergingId, setMergingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string; undo: () => Promise<boolean> } | null>(null);
  const [callbackChanges, setCallbackChanges] = useState<ReadonlyMap<string, CallbackChange>>(() => new Map());
  /** The sample café's callbacks this visitor added at the counter, with invented numbers, from this browser. */
  const demoLocal = useDemoCallbacks();
  const me = useSyncExternalStore(noSubscribe, visitorTag, () => null);
  const canEdit = role === "demo" ? true : can(role, "editPrices");
  const canToggle = role === "demo" || can(role, "markStocked");
  const canMerge = role === "demo" || can(role, "editPrices");

  const { lang } = useLang();
  const t = STRINGS[lang];

  /** Resolves true when fresh rows arrived. */
  const load = useCallback(async (): Promise<boolean> => {
    const since = new Date(Date.now() - HISTORY_DAYS * DAY_MS).toISOString();
    const [items, asks] = await Promise.all([
      backend().from("items").select("id, name_en, name_ar, price, price_source, known_words, stocked_at").eq("shop_id", shop.id),
      backend()
        .from("asks")
        .select("id, item_id, said, via, matched_by, visitor, created_at")
        .eq("shop_id", shop.id)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(ASK_LIMIT),
    ]);
    if (items.error || asks.error) {
      setError(true);
      return false;
    }
    // Customers waiting to hear. Best effort: if it fails, the week still shows, without them.
    let callbacks: Callback[] = [];
    try {
      const answer = await backend().rpc("shop_callbacks", { p_shop: shop.id });
      if (!answer.error) callbacks = readCallbacks(answer.data);
    } catch {
      callbacks = [];
    }
    const loadedItems = (items.data as ReportItem[]).map((item) => ({ ...item, price: item.price === null ? null : Number(item.price) }));

    let proof: ProofLoad | null = null;
    const stocked = loadedItems.filter((item) => item.stocked_at);
    if (stocked.length > 0) {
      const ids = stocked.map((item) => item.id);
      const earliest = Math.min(...stocked.map((item) => new Date(item.stocked_at as string).getTime()));
      const rows = await backend()
        .from("asks")
        .select("item_id, created_at, matched_by")
        .in("item_id", ids)
        .gte("created_at", new Date(earliest - PROOF_BEFORE_DAYS * DAY_MS).toISOString())
        .order("created_at", { ascending: false })
        .limit(PROOF_LIMIT);
      if (rows.error) {
        proof = { ok: false };
      } else {
        const list = (rows.data ?? []) as unknown as ProofAsk[];
        proof = { ok: true, ids: new Set(ids), rows: list, truncated: list.length >= PROOF_LIMIT };
      }
    }

    setError(false);
    setData({ items: loadedItems, asks: asks.data as ReportAsk[], proof, callbacks, at: new Date() });
    return true;
  }, [shop.id]);

  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (!stopped && document.visibilityState === "visible") await load();
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [load]);

  const overriddenItems = useMemo(() => {
    if (!data) return null;
    if (Object.keys(priceOverrides).length === 0 && stockOverrides.size === 0) return data.items;
    return data.items.map((item) => {
      const price = priceOverrides[item.id];
      const stocked = stockOverrides.has(item.id);
      if (!price && !stocked) return item;
      return { ...item, ...price, ...(stocked ? { stocked_at: stockOverrides.get(item.id) ?? null } : {}) };
    });
  }, [data, priceOverrides, stockOverrides]);

  /** The rows after the sample café's in-memory merges (the database has already merged a real shop's). */
  const merged = useMemo(() => {
    if (!data || !overriddenItems) return null;
    if (demoMerges.length === 0) return { items: overriddenItems, asks: data.asks, proof: data.proof };
    const { items, asks } = mergeLines(overriddenItems, data.asks, demoMerges);
    let proof = data.proof;
    if (proof?.ok) {
      // Proof rows were read for the items stocked at load time; a merged-in item's requests come from the week's rows.
      const into = mergeTargets(demoMerges);
      const loaded = proof.ids;
      const moved = proof.rows.map((row) => (into.has(row.item_id) ? { ...row, item_id: into.get(row.item_id)! } : row));
      const added = data.asks
        .filter((ask) => into.has(ask.item_id) && !loaded.has(ask.item_id))
        .map((ask) => ({ item_id: into.get(ask.item_id)!, created_at: ask.created_at, matched_by: ask.matched_by ?? null }));
      proof = { ...proof, ids: new Set([...loaded].map((id) => into.get(id) ?? id)), rows: [...moved, ...added] };
    }
    return { items, asks, proof };
  }, [data, overriddenItems, demoMerges]);
  const effectiveItems = merged?.items ?? null;

  const report = useMemo(() => (data && merged ? buildWeekReport(merged.items, merged.asks, data.at, { historyComplete: data.asks.length < ASK_LIMIT }) : null), [data, merged]);

  const truncated = data?.proof?.ok === true && data.proof.truncated;

  /** One entry per stocked item, from the items themselves: a stocked item that dropped out of the week still counts. */
  const proofEntries = useMemo((): ProofEntry[] => {
    if (!data || !merged || !effectiveItems) return [];
    const entries: ProofEntry[] = [];
    for (const item of effectiveItems) {
      const at = item.stocked_at;
      if (!at) continue;
      const stockedAt = new Date(at);
      const stored = data.items.find((row) => row.id === item.id)?.stocked_at ?? null;
      let source: readonly { item_id: string; created_at: string; matched_by?: string | null }[] | null;
      if (stored === at && merged.proof?.ok && merged.proof.ids.has(item.id)) source = merged.proof.rows;
      else if (stored === at && merged.proof && !merged.proof.ok) source = null;
      // Marked here and not reloaded yet (or the demo's in-memory mark or merge): the week's asks cover it.
      else source = merged.asks;
      if (!source) {
        entries.push({ item, at, proof: null });
        continue;
      }
      // The demo proves itself with its seeded rows only, so visitors' test asks don't skew it.
      const times = source
        .filter((row) => row.item_id === item.id && (!shop.isDemo || row.matched_by === "seed"))
        .map((row) => new Date(row.created_at));
      const now = new Date(Math.max(data.at.getTime(), stockedAt.getTime()));
      entries.push({ item, at, proof: stockProof(stockedAt, times, now), back: backInDemand(stockedAt, times, now) });
    }
    return entries;
  }, [data, merged, effectiveItems, shop.isDemo]);

  const stockedInfo = useMemo(() => {
    const map = new Map<string, StockedInfo>();
    for (const entry of proofEntries) map.set(entry.item.id, { at: entry.at, proof: entry.proof, hidePercent: truncated });
    return map;
  }, [proofEntries, truncated]);

  /** Callbacks by item: the loaded ones, the visitor's own in the sample café, with changes and demo merges applied. */
  const callbacks = useMemo(() => {
    if (!data || !effectiveItems) return new Map<string, ShownCallback[]>();
    const byName = new Map(effectiveItems.map((item) => [item.name_en.toLowerCase(), item.id]));
    const local: ShownCallback[] = shop.isDemo
      ? demoLocal.flatMap((entry) => {
          const itemId = byName.get(entry.name_en.toLowerCase());
          return itemId
            ? [{ id: `local:${entry.key}`, item_id: itemId, phone: entry.phone, lang: entry.lang, created_at: entry.at, told_at: null, came_back_at: null, mine: true }]
            : [];
        })
      : [];
    const into = mergeTargets(demoMerges);
    const all: ShownCallback[] = [];
    for (const callback of [...data.callbacks, ...local]) {
      const change = callbackChanges.get(callback.id);
      if (change === "removed") continue;
      all.push({ ...callback, ...(change ?? {}), item_id: into.get(callback.item_id) ?? callback.item_id });
    }
    return callbacksByItem(all, data.at) as Map<string, ShownCallback[]>;
  }, [data, effectiveItems, demoLocal, demoMerges, callbackChanges, shop.isDemo]);

  /** Customers still waiting to hear, for items not stocked yet. */
  const waiting = useMemo(() => {
    const map = new Map<string, number>();
    for (const [itemId, list] of callbacks) {
      if (stockedInfo.has(itemId)) continue;
      const count = list.filter((callback) => !callback.told_at).length;
      if (count > 0) map.set(itemId, count);
    }
    return map;
  }, [callbacks, stockedInfo]);

  function changeCallback(id: string, change: CallbackChange) {
    setCallbackChanges((prev) => new Map(prev).set(id, change));
  }

  function dropChange(id: string) {
    setCallbackChanges((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }

  /** Told, or came back. The sample café keeps it in memory; a real shop saves it. Resolves false when it failed. */
  async function markCallback(callback: ShownCallback, cameBack: boolean | null): Promise<boolean> {
    const now = new Date().toISOString();
    const told_at = callback.told_at ?? now;
    const came_back_at = cameBack === null ? callback.came_back_at : cameBack ? (callback.came_back_at ?? now) : null;
    changeCallback(callback.id, { told_at, came_back_at });
    if (shop.isDemo) return true;
    const { error: rpcError } = await backend().rpc("set_callback", { p_id: callback.id, p_told: true, p_came_back: Boolean(came_back_at) });
    if (rpcError) {
      dropChange(callback.id);
      return false;
    }
    if (await load()) dropChange(callback.id);
    return true;
  }

  async function removeCallback(callback: ShownCallback): Promise<boolean> {
    changeCallback(callback.id, "removed");
    if (shop.isDemo) {
      if (callback.id.startsWith("local:")) removeDemoCallback(callback.id.slice(6));
      return true;
    }
    const { error: deleteError } = await backend().from("callbacks").delete().eq("id", callback.id);
    if (deleteError) {
      dropChange(callback.id);
      return false;
    }
    if (await load()) dropChange(callback.id);
    return true;
  }

  /** Stocked items are out of "stock these first": the finding, the briefing and the supplier list. */
  const openLines = useMemo(() => (report ? report.lines.filter((line) => !stockedInfo.has(line.item.id)) : []), [report, stockedInfo]);
  const shownReport = useMemo(
    () => (report ? { ...report, stockFirst: report.stockFirst.filter((line: ItemLine) => !stockedInfo.has(line.item.id)) } : null),
    [report, stockedInfo],
  );

  const { monthlyProfit, recoveredTotal, stillLosingMonthly, hasStocked } = useMemo(() => {
    if (!report) return { monthlyProfit: null, recoveredTotal: 0, stillLosingMonthly: 0, hasStocked: false };
    let total = 0;
    let stillLosing = 0;
    for (const line of report.lines) {
      const proj = monthlyProjection(line.asks, line.item.price, margin) ?? 0;
      total += proj;
      if (!stockedInfo.has(line.item.id)) stillLosing += proj;
    }
    // Demand now served: the measured drop in requests since stocking, as money.
    let recovered = 0;
    for (const entry of proofEntries) {
      if (entry.proof) recovered += recoveredMonthly(entry.proof, entry.item.price, margin) ?? 0;
    }
    return {
      monthlyProfit: Math.round(total),
      recoveredTotal: Math.round(recovered),
      stillLosingMonthly: Math.round(stillLosing),
      hasStocked: proofEntries.length > 0,
    };
  }, [report, margin, stockedInfo, proofEntries]);

  async function toggleStocked(itemId: string) {
    const current = effectiveItems?.find((item) => item.id === itemId);
    if (!current) return;
    const on = !current.stocked_at;
    const optimistic = on ? new Date().toISOString() : null;
    setStockFailed(false);
    setStockOverrides((prev) => withEntry(prev, itemId, optimistic));
    if (shop.isDemo) return;
    const { data: stockedAt, error: rpcError } = await backend().rpc("set_item_stocked", { p_item: itemId, p_on: on });
    if (rpcError) {
      setStockOverrides((prev) => withoutEntry(prev, itemId, optimistic));
      setStockFailed(true);
      return;
    }
    const confirmed = on ? (typeof stockedAt === "string" ? stockedAt : optimistic) : null;
    setStockOverrides((prev) => (prev.get(itemId) === optimistic ? withEntry(prev, itemId, confirmed) : prev));
    if (await load()) setStockOverrides((prev) => withoutEntry(prev, itemId, confirmed));
  }

  async function setPrice(itemId: string, price: number | null): Promise<string | null> {
    if (shop.isDemo) {
      setPriceOverrides((prev) => ({
        ...prev,
        [itemId]: { price, price_source: price === null ? "none" : "owner" },
      }));
      return null;
    }
    const { data: rows, error: updateError } = await backend()
      .from("items")
      .update({ price, price_source: price === null ? "none" : "owner" })
      .eq("id", itemId)
      .select("id");
    if (updateError || !rows?.length) return t.priceFailed;
    await load();
    return null;
  }

  /** Merges one item into another. Resolves to an error message, or null when it worked; then offers Undo. */
  async function mergeItems(sourceId: string, targetId: string): Promise<string | null> {
    const st = STOCK_STRINGS[lang];
    const source = effectiveItems?.find((item) => item.id === sourceId);
    const target = effectiveItems?.find((item) => item.id === targetId);
    if (!source || !target) return st.mergeFailed;
    const text = st.merged(itemName(source, lang), itemName(target, lang));
    if (shop.isDemo) {
      const merge: Merge = { source: sourceId, target: targetId };
      setDemoMerges((prev) => [...prev, merge]);
      setToast({
        id: Date.now(),
        text,
        undo: async () => {
          setDemoMerges((prev) => prev.filter((other) => other !== merge));
          return true;
        },
      });
      return null;
    }
    const { data: snapshot, error: mergeError } = await backend().rpc("merge_items", { p_source: sourceId, p_target: targetId });
    if (mergeError || !snapshot) return st.mergeFailed;
    await load();
    setToast({
      id: Date.now(),
      text,
      undo: async () => {
        const undone = await backend().rpc("unmerge_items", { p_snapshot: snapshot });
        if (undone.error) return false;
        await load();
        return true;
      },
    });
    return null;
  }

  const closeToast = useCallback(() => setToast(null), []);

  // "Café Nour" gives "cafe-nour": accents dropped before anything else is replaced.
  const slug = shop.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/gi, "-").replace(/^-|-$/g, "") || "report";

  function exportCsv() {
    if (!report || report.lines.length === 0) return;
    const csv = reportToCsv(report.lines, shop.currency, lang);
    const date = data?.at.toISOString().slice(0, 10) ?? "week";
    downloadFile(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `${slug}-missed-sales-${date}.csv`);
  }

  /** "Remind me every Sunday": a calendar file; the phone's calendar does the reminding. */
  function downloadReminder() {
    try {
      const url = `${window.location.origin}${shop.isDemo ? "/demo" : `/shops/${shop.id}`}`;
      const ics = sundayReminderIcs({ shopId: shop.id, shopName: shop.name, url, title: t.reminder.title(shop.name), description: t.reminder.body, now: new Date() });
      downloadFile(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${slug}-sunday-reminder.ics`);
      setReminderNote("saved");
    } catch {
      setReminderNote("failed");
    }
  }

  const range = report ? profitRange(report.lost, MARGIN_OPTIONS) : null;
  const canSendSupplier = Boolean(report && openLines.some((line) => line.asks > 0));
  const supplierLines = useMemo(() => {
    const again = reorderId ? report?.lines.find((line) => line.item.id === reorderId) : undefined;
    return again ? [again, ...openLines.filter((line) => line !== again)] : openLines;
  }, [reorderId, report, openLines]);

  const counterHref = `/c/${shop.counterCode}`;

  return (
    <>
      <header className="title-row">
        <div>
          <h1>{t.title(shop.name)}</h1>
          <p className="finding">{shownReport ? <FindingSentence report={shownReport} currency={shop.currency} lang={lang} /> : error ? t.finding.failed : t.finding.loading}</p>
        </div>
        <div className="title-actions">
          <a className="button" href={counterHref}>
            {t.openCounter}
          </a>
          <ShareWeekButton report={report} shopName={shop.name} currency={shop.currency} />
          <button className="button" type="button" disabled={!report || report.lines.length === 0} onClick={exportCsv}>
            {t.exportCsv}
          </button>
          <button className="button button-primary" type="button" disabled={!canSendSupplier} onClick={() => setSupplierOpen(true)}>
            {t.sendSupplier}
          </button>
        </div>
      </header>

      {/* On a phone: the money first, one primary action, the rest under "More". Hidden on a desktop. */}
      <section className="panel week-hero phone-only" aria-label={t.kpis.label}>
        <p className="kpi-label">{t.hero.label}</p>
        <p className="hero-figure money hue-figure" dir="ltr">
          {report ? (
            <>
              <span className="unit-before">{shop.currency}</span> {money(report.lost)}
            </>
          ) : (
            <span className="loading-bar" style={{ width: 160 }} />
          )}
        </p>
        {report && (
          <p className={`kpi-sub ${report.lost > report.lostBefore ? "is-bad" : report.lost < report.lostBefore ? "is-good" : ""}`}>
            {t.change(report.lost, report.lostBefore, `${shop.currency} `).text}
          </p>
        )}
        {range && <p className="hero-range">{t.range(shop.currency, range.low, range.high, range.lowMargin, range.highMargin)}</p>}
        <p className="hero-finding">{shownReport ? <FindingSentence report={shownReport} currency={shop.currency} lang={lang} /> : error ? t.finding.failed : t.finding.loading}</p>
        <div className="hero-actions">
          <button className="button button-primary" type="button" disabled={!canSendSupplier} onClick={() => setSupplierOpen(true)}>
            {t.sendSupplier}
          </button>
          <details className="more-menu" open={moreOpen} onToggle={(event) => setMoreOpen(event.currentTarget.open)}>
            <summary className="button">{t.more}</summary>
            {moreOpen && (
              <div className="more-list">
                <a className="button" href={counterHref}>
                  {t.openCounter}
                </a>
                <ShareWeekButton report={report} shopName={shop.name} currency={shop.currency} />
                <button className="button" type="button" disabled={!report || report.lines.length === 0} onClick={exportCsv}>
                  {t.exportCsv}
                </button>
              </div>
            )}
          </details>
        </div>
      </section>

      {error && (
        <div className="panel report-error" role="alert">
          <p className="error-block">
            {t.loadFailed} {data ? t.showingFrom(clock(data.at)) : ""}
            <button type="button" className="button-text button" onClick={() => void load()}>
              {t.retry}
            </button>
          </p>
        </div>
      )}

      {stockFailed && (
        <div className="panel report-error" role="alert">
          <p className="error-block">
            {t.stockFailed}
            <button type="button" className="button-text button" onClick={() => setStockFailed(false)}>
              {t.dismiss}
            </button>
          </p>
        </div>
      )}

      <section className="kpis panel" aria-label={t.kpis.label}>
        <Kpi label={t.kpis.lost} lead value={report ? <span className="money hue-figure" dir="ltr"><span className="unit-before">{shop.currency}</span> {money(report.lost)}</span> : null} sub={report ? t.change(report.lost, report.lostBefore, `${shop.currency} `) : null} note={range ? t.kpiRange(shop.currency, range.low, range.high, range.lowMargin, range.highMargin) : null} badWhenUp />
        <Kpi label={t.kpis.asks} value={report ? <span className="num">{report.asks}</span> : null} sub={report ? t.change(report.asks, report.asksBefore) : null} badWhenUp />
        <Kpi label={t.kpis.items} value={report ? <span className="num">{report.lines.filter((line) => line.asks > 0).length}</span> : null} sub={report ? { text: report.unpricedAsks ? t.kpis.unpriced(report.unpricedAsks) : t.kpis.allPriced, sign: 0 } : null} />
        <div className="margin-bar">
          <div className="margin-summary">
            {hasStocked ? (
              <>
                <div className="margin-metric">
                  <span className="kpi-label">
                    {margin < 1 ? t.margin.recoveredProfit : t.margin.recoveredRevenue} <span className="sub">{t.estimate}</span>
                  </span>
                  <span className="margin-value money is-recovered" dir="ltr">
                    <span className="unit-before">{shop.currency}</span> {truncated ? "—" : money(recoveredTotal)}
                  </span>
                </div>
                <div className="margin-metric">
                  <span className="kpi-label">{t.margin.stillLosing}</span>
                  <span className="margin-value money hue-figure" dir="ltr">
                    <span className="unit-before">{shop.currency}</span> {money(stillLosingMonthly)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <span className="kpi-label">{margin < 1 ? t.margin.profitTitle : t.margin.revenueTitle}</span>
                <span className="margin-value money hue-figure" dir="ltr">
                  {monthlyProfit !== null ? (
                    <>
                      <span className="unit-before">{shop.currency}</span> {money(monthlyProfit)}
                    </>
                  ) : (
                    <span className="loading-bar" style={{ width: 96 }} />
                  )}
                </span>
              </>
            )}
          </div>
          <div className="margin-controls" role="group" aria-label={t.margin.label}>
            <span className="sub">{t.margin.label}:</span>
            {MARGIN_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className={`margin-pill${margin === option ? " is-active" : ""}`}
                aria-pressed={margin === option}
                onClick={() => setMargin(option)}
              >
                {option === 1 ? t.margin.revenueOption : `${Math.round(option * 100)}%`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {shownReport ? (
        shownReport.asks + shownReport.asksBefore > 0 && (
          <Briefing
            report={shownReport}
            currency={shop.currency}
            footer={
              <>
                <button type="button" className="button" onClick={downloadReminder}>
                  {t.reminder.button}
                </button>
                {reminderNote && (
                  <p className="reminder-note" role="status">
                    {reminderNote === "saved" ? t.reminder.saved : t.reminder.failed}
                  </p>
                )}
              </>
            }
          />
        )
      ) : (
        <section className="panel briefing-loading" aria-label={t.briefing.title}>
          <LoadingRows rows={3} />
        </section>
      )}

      {hasStocked && (
        <ProofPanel
          entries={proofEntries}
          truncated={truncated}
          onUnstock={canToggle ? toggleStocked : undefined}
          callbacks={callbacks}
          callbackActions={{
            shopName: shop.name,
            isDemo: shop.isDemo,
            onTell: (callback) => markCallback(callback, null),
            onCameBack: (callback, on) => markCallback(callback, on),
            onRemove: removeCallback,
          }}
          onReorder={(itemId) => {
            setReorderId(itemId);
            setSupplierOpen(true);
          }}
        />
      )}

      {report && report.asks === 0 && report.asksBefore === 0 ? (
        <section className="panel onboarding-panel" aria-labelledby="onboarding-title">
          <h2 id="onboarding-title">{t.onboarding.title}</h2>
          <p className="onboarding-body">{t.onboarding.body}</p>
          <div className="onboarding-link-row">
            <span className="sub">{t.onboarding.counterLabel}</span>
            <code className="onboarding-link" dir="ltr">{counterHref}</code>
          </div>
          <div className="onboarding-actions">
            <a className="button button-primary" href={`/shops/${shop.id}/qr`}>
              {t.onboarding.printQr}
            </a>
            <a className="button" href={counterHref}>
              {t.onboarding.tryCounter}
            </a>
          </div>
        </section>
      ) : (
        <div className="report-grid">
          <section className="panel stock-panel" aria-labelledby="stock-title">
            <div className="panel-head">
              <h2 id="stock-title">{t.stock.title}</h2>
              <span className="panel-meta">{t.stock.meta}</span>
            </div>
            {report ? <StockList lines={report.lines} currency={shop.currency} canEdit={canEdit} margin={margin} stocked={stockedInfo} onToggleStocked={canToggle ? toggleStocked : undefined} onPrice={setPrice} onMerge={canMerge && (effectiveItems?.length ?? 0) > 1 ? setMergingId : undefined} waiting={waiting} /> : <LoadingRows rows={6} />}
          </section>

          <div className="side-column">
            <section className="panel" aria-labelledby="days-title">
              <div className="panel-head">
                <h2 id="days-title">{t.days.title}</h2>
                <span className="panel-meta">{shop.currency}</span>
              </div>
              {report ? <DayChart days={report.days} before={report.daysBefore} currency={shop.currency} /> : <div className="loading-block" style={{ height: 200 }} />}
            </section>

            <section className="panel" aria-labelledby="recent-title">
              <div className="panel-head">
                <h2 id="recent-title">{t.recent.title}</h2>
                <span className="panel-meta">{data ? t.recent.updated(clock(data.at)) : ""}</span>
              </div>
              {report ? (
                report.recent.length ? (
                  <ul className="recent-list">
                    {report.recent.slice(0, 5).map((ask) => (
                      <li key={ask.id} className="recent-row">
                        <div>
                          <p>{lang === "ar" ? "«" : "“"}<bdi>{ask.said}</bdi>{lang === "ar" ? "»" : "”"}</p>
                          <p className="sub">
                            {t.recent.arrow} {ask.item ? <bdi>{itemName(ask.item, lang)}</bdi> : t.recent.removed} · {t.timeAgo(ask.created_at)}
                          </p>
                        </div>
                        {shop.isDemo && me && ask.visitor === me && <span className="pill pill-hue">{t.recent.you}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty-line">{t.recent.empty}</p>
                )
              ) : (
                <LoadingRows rows={4} />
              )}
            </section>
          </div>
        </div>
      )}

      {mergingId && effectiveItems && effectiveItems.some((item) => item.id === mergingId) && (
        <MergeDialog
          source={effectiveItems.find((item) => item.id === mergingId)!}
          items={effectiveItems}
          onMerge={(targetId) => mergeItems(mergingId, targetId)}
          onClose={() => setMergingId(null)}
        />
      )}

      {toast && <MergeToast key={toast.id} text={toast.text} onUndo={toast.undo} onDone={closeToast} />}

      {supplierOpen && report && (
        <SupplierDialog
          key={reorderId ?? "open"}
          shopName={shop.name}
          lines={supplierLines}
          onClose={() => {
            setSupplierOpen(false);
            setReorderId(null);
          }}
        />
      )}
    </>
  );
}

function FindingSentence({ report, currency, lang }: { report: ReturnType<typeof buildWeekReport>; currency: string; lang: Lang }) {
  const t = STRINGS[lang].finding;
  if (report.asks === 0) return <>{t.none}</>;
  const first = report.stockFirst[0];
  const lead = t.lead(report.asks, currency, report.lost);
  if (!first) return <>{lead}</>;
  // English keeps the lower-case name inside the sentence; Arabic has no case.
  const name = lang === "ar" ? itemName(first.item, lang) : first.item.name_en.toLowerCase();
  return (
    <>
      {lead} {t.stockBefore}
      <bdi>{name}</bdi>
      {t.stockAfter(first.asks, currency, first.lost ?? 0)}
    </>
  );
}

/** "14:05": the time figures were read, in Latin digits in both languages. */
function clock(at: Date): string {
  return at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function Kpi({
  label,
  value,
  sub,
  note,
  lead,
  badWhenUp,
}: {
  label: string;
  value: React.ReactNode | null;
  sub: { text: string; sign: -1 | 0 | 1 } | null;
  /** A second, quieter line under the change. */
  note?: string | null;
  lead?: boolean;
  badWhenUp?: boolean;
}) {
  const tone = !sub || sub.sign === 0 || !badWhenUp ? "" : sub.sign > 0 ? "is-bad" : "is-good";
  return (
    <div className={`kpi${lead ? " kpi-lead" : ""}`}>
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value ?? <span className="loading-bar" style={{ width: 96 }} />}</p>
      <p className={`kpi-sub ${tone}`}>{sub ? sub.text : " "}</p>
      {note && <p className="kpi-range">{note}</p>}
    </div>
  );
}

function LoadingRows({ rows }: { rows: number }) {
  const { lang } = useLang();
  return (
    <div aria-busy="true" aria-label={STRINGS[lang].loading}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="loading-row">
          <span className="loading-bar" style={{ width: `${40 + ((index * 17) % 35)}%` }} />
          <span className="loading-bar" style={{ width: 48 }} />
        </div>
      ))}
    </div>
  );
}

/** Saves a file the browser made, through a temporary link. */
function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function noSubscribe() {
  return () => {};
}
