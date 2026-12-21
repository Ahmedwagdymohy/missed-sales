"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReportItem } from "@/lib/report";
import { normalizeSaid } from "@/lib/normalize";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./stock-strings";
import { itemName } from "./strings";

/** Picks the item `source` is the same as. `onMerge` resolves to an error message, or null when it worked. */
export function MergeDialog({
  source,
  items,
  onMerge,
  onClose,
}: {
  source: ReportItem;
  items: readonly ReportItem[];
  onMerge: (targetId: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sourceName = itemName(source, lang);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const candidates = useMemo(() => {
    const key = normalizeSaid(filter);
    return items
      .filter((item) => item.id !== source.id)
      .filter((item) => !key || [item.name_en, item.name_ar ?? "", ...item.known_words].some((word) => normalizeSaid(word).includes(key)))
      .sort((a, b) => itemName(a, lang).localeCompare(itemName(b, lang), lang));
  }, [items, source.id, filter, lang]);

  const target = items.find((item) => item.id === picked) ?? null;

  async function confirm() {
    if (!target || busy) return;
    setBusy(true);
    setError(null);
    const failure = await onMerge(target.id);
    setBusy(false);
    if (failure) setError(failure);
    else onClose();
  }

  return (
    <dialog ref={dialog} className="supplier-dialog merge-dialog" aria-labelledby="merge-title" onClose={onClose}>
      <h2 id="merge-title">{t.mergeTitle(sourceName)}</h2>
      <p className="muted">{t.mergeIntro(sourceName)}</p>
      <label className="sr-only" htmlFor="merge-filter">
        {t.mergeFilter}
      </label>
      <input
        id="merge-filter"
        className="input merge-filter"
        placeholder={t.mergeFilter}
        value={filter}
        dir="auto"
        autoComplete="off"
        onChange={(event) => setFilter(event.target.value)}
      />
      {candidates.length === 0 ? (
        <p className="muted merge-empty">{t.mergeNone}</p>
      ) : (
        <div className="merge-options" role="radiogroup" aria-labelledby="merge-title">
          {candidates.map((item) => (
            <label key={item.id} className={`merge-option${picked === item.id ? " is-picked" : ""}`}>
              <input type="radio" name="merge-target" value={item.id} checked={picked === item.id} onChange={() => setPicked(item.id)} />
              <span className="merge-names">
                <bdi>{itemName(item, lang)}</bdi>
                {lang === "ar" ? (
                  <span className="sub merge-alt" lang="en" dir="ltr">
                    {item.name_en}
                  </span>
                ) : item.name_ar ? (
                  <span className="sub merge-alt" lang="ar" dir="rtl">
                    {item.name_ar}
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      )}
      <p role="alert" className="field-error merge-error">
        {error ?? ""}
      </p>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>
          {t.cancel}
        </button>
        <button type="button" className="button button-primary" disabled={!target || busy} onClick={() => void confirm()}>
          {busy ? t.mergeBusy : target ? t.mergeConfirm(itemName(target, lang)) : t.mergePick}
        </button>
      </div>
    </dialog>
  );
}
