"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { dirOf } from "@/lib/i18n";
import { supplierMessage, type ItemLine } from "@/lib/report";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS, itemName } from "./strings";

/** The order request, with item checkboxes and quantity overrides ready to copy or send on WhatsApp. */
export function SupplierDialog({
  shopName,
  lines,
  onClose,
}: {
  shopName: string;
  lines: ItemLine[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const { lang } = useLang();
  const t = STRINGS[lang].supplier;

  const candidates = useMemo(() => lines.filter((line) => line.asks > 0), [lines]);
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(candidates.map((line, index) => [line.item.id, index < 8])),
  );
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(candidates.map((line) => [line.item.id, Math.max(1, line.asks)])),
  );

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const selectedLines = useMemo(
    () => candidates.filter((line) => selected[line.item.id]),
    [candidates, selected],
  );
  const message = useMemo(
    () => supplierMessage(shopName, selectedLines, lang, quantities),
    [shopName, selectedLines, lang, quantities],
  );

  function toggleItem(itemId: string) {
    setSelected((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
    setCopied("idle");
  }

  function stepQty(itemId: string, delta: number) {
    setQuantities((prev) => ({
      ...prev,
      [itemId]: Math.min(999, Math.max(1, (prev[itemId] ?? 1) + delta)),
    }));
    setCopied("idle");
  }

  function changeQty(itemId: string, raw: string) {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    setQuantities((prev) => ({
      ...prev,
      [itemId]: Math.min(999, Math.max(1, parsed)),
    }));
    setCopied("idle");
  }

  async function copy() {
    if (!selectedLines.length) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <dialog ref={dialog} className="supplier-dialog" aria-labelledby="supplier-title" onClose={onClose}>
      <h2 id="supplier-title">{t.title}</h2>
      <p className="muted">{t.intro}</p>

      {candidates.length > 0 && (
        <div className="supplier-items" role="group" aria-label={t.selectItems}>
          {candidates.map((line) => {
            const id = line.item.id;
            const name = itemName(line.item, lang);
            const isSelected = Boolean(selected[id]);
            const qty = quantities[id] ?? Math.max(1, line.asks);
            return (
              <div key={id} className={`supplier-item-row${isSelected ? "" : " is-unchecked"}`}>
                <label className="supplier-check">
                  <input type="checkbox" checked={isSelected} onChange={() => toggleItem(id)} />
                  <span className="supplier-check-label">
                    <bdi>{name}</bdi> <span className="sub num">({t.asksCount(line.asks)})</span>
                  </span>
                </label>
                <div className="qty-stepper">
                  <button
                    type="button"
                    className="qty-btn"
                    disabled={!isSelected || qty <= 1}
                    onClick={() => stepQty(id, -1)}
                    aria-label={t.decreaseQty(name)}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    className="input qty-input num"
                    disabled={!isSelected}
                    value={qty}
                    onChange={(event) => changeQty(id, event.target.value)}
                    aria-label={t.qtyInput(name)}
                  />
                  <span className="qty-times" aria-hidden="true">×</span>
                  <button
                    type="button"
                    className="qty-btn"
                    disabled={!isSelected || qty >= 999}
                    onClick={() => stepQty(id, 1)}
                    aria-label={t.increaseQty(name)}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <pre className="supplier-message" dir={dirOf(lang)}>
        {selectedLines.length ? message : t.emptySelection}
      </pre>
      <p role="status" className="muted copy-status">
        {copied === "done" ? t.copied : copied === "failed" ? t.copyFailed : ""}
      </p>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>
          {t.close}
        </button>
        <button type="button" className="button" disabled={selectedLines.length === 0} onClick={copy}>
          {t.copy}
        </button>
        {selectedLines.length > 0 ? (
          <a className="button button-primary" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            {t.whatsapp}
          </a>
        ) : (
          <button type="button" className="button button-primary" disabled>
            {t.whatsapp}
          </button>
        )}
      </div>
    </dialog>
  );
}
