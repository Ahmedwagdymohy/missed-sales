"use client";
import { useState } from "react";
import { monthlyProjection, type ItemLine } from "@/lib/report";
import { money } from "@/lib/format";
import type { StockProof } from "@/lib/proof";
import { useLang } from "@/components/i18n/useLang";
import { dateIn, isolate, type Lang } from "@/lib/i18n";
import { STRINGS } from "./stock-strings";
import { percent } from "./strings";

const ROWS = 6;

/** The name to show: Arabic first in Arabic mode when the item has one, else the English name. */
function displayName(item: ItemLine["item"], lang: Lang): string {
  return lang === "ar" && item.name_ar ? item.name_ar : item.name_en;
}

/** What the list needs to know about a stocked item. */
export type StockedInfo = {
  /** When it was marked stocked (ISO). */
  at: string;
  /** Before vs since; null when the figures couldn't load. */
  proof: StockProof | null;
  /** True when the proof query hit its row limit, so percentages can't be trusted. */
  hidePercent: boolean;
};

type Props = {
  lines: ItemLine[];
  currency: string;
  canEdit: boolean;
  margin?: number;
  stocked?: ReadonlyMap<string, StockedInfo>;
  onToggleStocked?: (itemId: string) => void;
  onPrice: (itemId: string, price: number | null) => Promise<string | null>;
  /** Opens "Merge into…" for this item; absent where the viewer can't merge. */
  onMerge?: (itemId: string) => void;
  /** Customers waiting for a message when an item is in, by item id (unstocked items only). */
  waiting?: ReadonlyMap<string, number>;
};

/** Every item asked for this week, most money first, with the words customers actually used. */
export function StockList({ lines, currency, canEdit, margin, stocked, onToggleStocked, onPrice, onMerge, waiting }: Props) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  /** Rows opened on a phone, where lines start collapsed; null means only the first is open. Desktop shows all. */
  const [openRows, setOpenRows] = useState<ReadonlySet<string> | null>(null);
  const top = Math.max(1, ...lines.map((line) => line.lost ?? 0));
  const current = lines.filter((line) => line.asks > 0);
  const gone = lines.length - current.length;
  const weeks = lines[0]?.weeksCompared ?? 0;
  const before = t.weeksBefore(weeks);

  if (current.length === 0) {
    return (
      <p className="empty-line">{t.empty}</p>
    );
  }

  return (
    <>
      <div className="stock-head" aria-hidden="true">
        <span>{t.headItem}</span>
        <span className="num-col">{t.headAsks}</span>
        <span className="num-col">{t.headLost}</span>
      </div>
      <ol className="stock-list">
        {(showAll ? current : current.slice(0, ROWS)).map((line, index) => {
          const info = stocked?.get(line.item.id);
          const isStocked = info !== undefined;
          const rowOpen = openRows ? openRows.has(line.item.id) : index === 0;
          const toggleRow = () =>
            setOpenRows((prev) => {
              const next = new Set(prev ?? (current[0] ? [current[0].item.id] : []));
              if (next.has(line.item.id)) next.delete(line.item.id);
              else next.add(line.item.id);
              return next;
            });
          return (
          <li key={line.item.id} className={`stock-row${isStocked ? " is-stocked" : ""}${rowOpen ? " is-open" : ""}`}>
            <div className="stock-name">
              <span className="rank num">{index + 1}</span>
              <div>
                <p className="item-name">
                  {lang === "ar" && line.item.name_ar ? (
                    <>
                      {line.item.name_ar}
                      <span className="item-ar" lang="en" dir="ltr">
                        {line.item.name_en}
                      </span>
                    </>
                  ) : (
                    <>
                      {line.item.name_en}
                      {line.item.name_ar && (
                        <span className="ar item-ar" lang="ar" dir="rtl">
                          {line.item.name_ar}
                        </span>
                      )}
                    </>
                  )}
                  <TrendBadge line={line} />
                </p>
                {!info && (waiting?.get(line.item.id) ?? 0) > 0 && (
                  <p className="sub waiting-note">{t.waitingToHear(waiting?.get(line.item.id) ?? 0)}</p>
                )}
                {info && (
                  <p className="sub stocked-note">
                    <span>{t.stockedOn(dateIn(lang, new Date(info.at), { day: "numeric", month: "short" }))}</span>
                    <ProofChip info={info} lang={lang} />
                  </p>
                )}
                <p className="said-as row-detail" aria-label={t.saidAria}>
                  {line.saidAs.slice(0, 4).map((said) => (
                    <span key={said} className="said">
                      {lang === "ar" ? "«" : "“"}<bdi>{said}</bdi>{lang === "ar" ? "»" : "”"}
                    </span>
                  ))}
                  {line.heard.length > 0 && (
                    <button
                      type="button"
                      className="said-more"
                      aria-expanded={openId === line.item.id}
                      aria-controls={`heard-${line.item.id}`}
                      onClick={() => setOpenId(openId === line.item.id ? null : line.item.id)}
                    >
                      {openId === line.item.id
                        ? line.saidAs.length > 4
                          ? t.lessWords
                          : t.hideWords
                        : line.saidAs.length > 4
                          ? t.more(line.saidAs.length - 4)
                          : t.howWords}
                    </button>
                  )}
                </p>
                {openId === line.item.id && line.heard.length > 0 && (
                  <ul id={`heard-${line.item.id}`} className="heard-list row-detail" aria-label={t.howTitle}>
                    {line.heard.map((word) => (
                      <li key={word.said}>
                        <bdi className="heard-said">{word.said}</bdi>
                        <span className="num">{t.times(word.count)}</span>
                        {word.how && <span className="heard-how">{t.how[word.how]}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="sub mobile-asks num">
                  {t.asks(line.asks)} · {line.asksBefore > 0 ? t.beforeWeek(line.asksBefore) : line.asksEarlier > 0 ? t.noneBefore : t.newThisWeek}
                </p>
                {(() => {
                  const projected = margin !== undefined ? monthlyProjection(line.asks, line.item.price, margin) : line.monthlyIfStocked;
                  return projected !== null ? (
                    <p className="sub projection num row-detail">
                      {t.monthly(currency, money(Math.round(projected)))}
                    </p>
                  ) : null;
                })()}
                {line.lost !== null && (
                  <span className="share-bar" style={{ width: `${Math.max(2, (line.lost / top) * 100)}%` }} aria-hidden="true" />
                )}
                <button type="button" className="row-toggle" aria-expanded={rowOpen} onClick={toggleRow}>
                  {rowOpen ? t.rowClose : t.rowOpen}
                </button>
              </div>
            </div>
            <div className="num-col">
              <span className="num">{line.asks}</span>
              <span className="sub num">{line.asksBefore > 0 || line.asksEarlier > 0 ? t.beforeShort(line.asksBefore) : t.newShort}</span>
            </div>
            <div className="num-col">
              {line.lost === null ? (
                <span className="muted">—</span>
              ) : (
                <span className="money">
                  <span className="unit-before">{currency}</span> {money(line.lost)}
                </span>
              )}
              <div className="row-detail num-col-detail">
                <PriceCell line={line} currency={currency} canEdit={canEdit} onPrice={onPrice} />
              </div>
              {onToggleStocked && (
                <button
                  type="button"
                  className={`stock-toggle row-detail${isStocked ? " is-stocked" : ""}`}
                  aria-pressed={isStocked}
                  onClick={() => onToggleStocked(line.item.id)}
                >
                  {isStocked ? t.stocked : t.markStocked}
                </button>
              )}
              {onMerge && (
                <button type="button" className="merge-button row-detail" onClick={() => onMerge(line.item.id)} aria-label={t.mergeAria(displayName(line.item, lang))}>
                  {t.merge}
                </button>
              )}
            </div>
          </li>
          );
        })}
      </ol>
      {current.length > ROWS && (
        <button type="button" className="button show-all" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
          {showAll ? t.showTop(ROWS) : t.showAll(current.length)}
        </button>
      )}
      {gone > 0 && <p className="list-foot muted">{t.goneFoot(gone)}</p>}
      <p className="list-foot list-note muted">
        {t.methodNote}
        {weeks > 0 && t.trendNote(before)}
      </p>
    </>
  );
}

/** "−83%" when measured, "measuring" while too new to tell; nothing without a baseline. */
function ProofChip({ info, lang }: { info: StockedInfo; lang: Lang }) {
  const t = STRINGS[lang];
  const proof = info.proof;
  if (!proof) return null;
  if (proof.status === "measuring") return <span className="pill proof-chip">{t.chipMeasuring}</span>;
  if (proof.change === null || info.hidePercent) return null;
  const tone = proof.status === "working" ? " is-good" : " is-bad";
  const text = percent(proof.change);
  return (
    <span className={`pill proof-chip num${tone}`} title={t.chipTitle}>
      {lang === "ar" ? isolate(text) : text}
      <span className="sr-only">: {t.chipTitle}</span>
    </span>
  );
}

/** "Rising" or "New" in words, with the figures behind it for screen readers and on hover. */
function TrendBadge({ line }: { line: ItemLine }) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  if (!line.trend) return null;
  const before = t.weeksBefore(line.weeksCompared);
  const average = (line.weeklyAverage ?? 0).toLocaleString("en-US", { maximumFractionDigits: 1 });
  const detail =
    line.trend === "rising"
      ? t.risingDetail(line.asks, average, before)
      : t.newDetail(before);
  return (
    <span className={`pill trend-pill trend-${line.trend}`} title={detail}>
      {line.trend === "rising" ? t.rising : t.newTrend}
      <span className="sr-only">: {detail}</span>
    </span>
  );
}

function PriceCell({ line, currency, canEdit, onPrice }: { line: ItemLine; currency: string; canEdit: boolean; onPrice: Props["onPrice"] }) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const name = displayName(line.item, lang);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(line.item.price?.toString() ?? "");
  // The range message is resolved at render, so it follows a language switch; server messages stay as sent.
  const [error, setError] = useState<{ kind: "range" } | { kind: "server"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const label = line.item.price === null ? t.noPrice : t.each(money(line.item.price), line.item.price_source === "estimate");

  if (!editing) {
    return canEdit ? (
      <button type="button" className="sub price-button" onClick={() => { setValue(line.item.price?.toString() ?? ""); setError(null); setEditing(true); }} aria-label={t.setPriceAria(name, label)}>
        {line.item.price === null ? t.setPrice : label}
      </button>
    ) : (
      <span className="sub">{label}</span>
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    const price = trimmed === "" ? null : Number(trimmed);
    if (price !== null && (!Number.isFinite(price) || price < 0 || price > 99999)) {
      setError({ kind: "range" });
      return;
    }
    setSaving(true);
    const failure = await onPrice(line.item.id, price);
    setSaving(false);
    if (failure) setError({ kind: "server", text: failure });
    else setEditing(false);
  }

  return (
    <form className="price-form" onSubmit={save}>
      <label className="sr-only" htmlFor={`price-${line.item.id}`}>
        {t.priceOf(name, currency)}
      </label>
      <input
        id={`price-${line.item.id}`}
        className="input price-input num"
        inputMode="decimal"
        value={value}
        autoFocus
        onChange={(event) => setValue(event.target.value)}
        aria-describedby={error ? `price-error-${line.item.id}` : undefined}
      />
      <button className="button" type="submit" disabled={saving}>
        {saving ? t.saving : t.save}
      </button>
      {error && (
        <span id={`price-error-${line.item.id}`} role="alert" className="field-error">
          {error.kind === "range" ? t.priceRange : error.text}
        </span>
      )}
    </form>
  );
}
