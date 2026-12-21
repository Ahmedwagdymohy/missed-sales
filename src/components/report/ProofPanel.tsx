"use client";
import type { BackInDemand, StockProof } from "@/lib/proof";
import type { ReportItem } from "@/lib/report";
import { dateIn } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS, itemName } from "./strings";
import { CallbackList, type ShownCallback } from "./CallbackList";

/** One stocked item: when it was stocked and what requests did before and since. */
export type ProofEntry = {
  item: ReportItem;
  /** When it was marked stocked (ISO). */
  at: string;
  /** Null when the before-and-after figures couldn't load. */
  proof: StockProof | null;
  /** Customers asking for it again since stocking: maybe out of stock again. */
  back?: BackInDemand | null;
};

type Props = {
  entries: ProofEntry[];
  /** The proof query hit its row limit: the before figures are cut short, so no percentages. */
  truncated: boolean;
  /** Owners, managers and the demo can unmark an item here. */
  onUnstock?: (itemId: string) => void;
  /** Customers waiting to hear, by item id. */
  callbacks?: ReadonlyMap<string, ShownCallback[]>;
  /** What the callback lists need besides their rows. */
  callbackActions?: Omit<React.ComponentProps<typeof CallbackList>, "item" | "callbacks">;
  /** "Reorder": opens the supplier list with this item on it. */
  onReorder?: (itemId: string) => void;
};

const STATUS_ORDER: Record<StockProof["status"], number> = { working: 0, "still-asked": 1, "no-baseline": 2, measuring: 3 };

function rank(entry: ProofEntry): number {
  if (entry.back) return -1;
  return entry.proof ? STATUS_ORDER[entry.proof.status] : 4;
}

/** Asked for again first (it may need reordering), then working and the biggest drop; measuring and no figures last. */
function sortEntries(entries: ProofEntry[]): ProofEntry[] {
  return [...entries].sort((a, b) => {
    const byStatus = rank(a) - rank(b);
    if (byStatus !== 0) return byStatus;
    const changeA = a.proof?.change ?? Number.POSITIVE_INFINITY;
    const changeB = b.proof?.change ?? Number.POSITIVE_INFINITY;
    if (changeA !== changeB) return changeA < changeB ? -1 : 1;
    return b.at.localeCompare(a.at);
  });
}

/** "Since you stocked": measured before-and-after for every stocked item. Evidence, not a projection. */
export function ProofPanel({ entries, truncated, onUnstock, callbacks, callbackActions, onReorder }: Props) {
  const { lang } = useLang();
  const t = STRINGS[lang].proof;
  if (entries.length === 0) return null;
  const sorted = sortEntries(entries);

  let before = 0;
  let after = 0;
  let measured = 0;
  if (!truncated) {
    for (const entry of entries) {
      const proof = entry.proof;
      if (!proof || proof.perWeekAfter === null) continue;
      if (proof.status !== "working" && proof.status !== "still-asked") continue;
      before += proof.perWeekBefore;
      after += proof.perWeekAfter;
      measured += 1;
    }
  }
  const roundedBefore = Math.round(before * 10) / 10;
  const roundedAfter = Math.round(after * 10) / 10;
  const headline =
    measured === 0 ? null : after < before ? t.headlineFell(roundedBefore, roundedAfter) : t.headlineNotYet(roundedBefore, roundedAfter);

  return (
    <section className="panel proof-panel" aria-labelledby="proof-title">
      <div className="panel-head">
        <h2 id="proof-title">{t.title}</h2>
        <span className="panel-meta">{t.meta}</span>
      </div>
      {headline && <p className="proof-headline">{headline}</p>}
      <ul className="proof-list">
        {sorted.map((entry) => {
          const name = itemName(entry.item, lang);
          const proof = entry.proof;
          const status = proof?.status ?? null;
          return (
            <li key={entry.item.id} className="proof-row">
              <div className="proof-main">
                <p className="proof-name">
                  <bdi>{name}</bdi>
                  <span className="sub">{t.stockedOn(dateIn(lang, new Date(entry.at), { day: "numeric", month: "short" }))}</span>
                </p>
                <p className="proof-detail">{detail(entry, truncated, t)}</p>
              </div>
              <div className="proof-actions">
                {status && (
                  <span className={`pill proof-chip${status === "working" ? " is-good" : status === "still-asked" ? " is-bad" : ""}`}>
                    {t.chip[status]}
                  </span>
                )}
                {onUnstock && (
                  <button type="button" className="stock-toggle is-stocked" aria-label={t.unstockAria(name)} onClick={() => onUnstock(entry.item.id)}>
                    {t.unstock}
                  </button>
                )}
              </div>
              {entry.back && (
                <div className="back-alert" role="status">
                  <p>{t.back(lang === "ar" ? name : name.toLowerCase(), entry.back.asks, dateIn(lang, entry.back.since, { weekday: "short", day: "numeric", month: "short" }))}</p>
                  {onReorder && (
                    <button type="button" className="button button-primary" aria-label={t.reorderAria(name)} onClick={() => onReorder(entry.item.id)}>
                      {t.reorder}
                    </button>
                  )}
                </div>
              )}
              {callbackActions && (callbacks?.get(entry.item.id)?.length ?? 0) > 0 && (
                <CallbackList item={entry.item} callbacks={callbacks?.get(entry.item.id) ?? []} {...callbackActions} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function detail(entry: ProofEntry, truncated: boolean, t: (typeof STRINGS)["en"]["proof"]): string {
  const proof = entry.proof;
  if (!proof) return t.failed;
  if (proof.status === "measuring") return t.measuring(Math.max(0, Math.floor(proof.daysSince)));
  if (truncated) return t.truncated;
  if (proof.status === "no-baseline") return t.noBaseline;
  if (proof.status === "still-asked") return t.stillAsked(proof.perWeekAfter ?? 0);
  return t.working(proof.perWeekBefore, proof.perWeekAfter ?? 0, proof.change);
}
