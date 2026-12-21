"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./stock-strings";

const SHOW_MS = 10_000;
const AFTER_UNDO_MS = 4_000;

type Status = "ready" | "busy" | "undone" | "failed";

/** "Merged X into Y. Undo", for 10 seconds. `onUndo` resolves true when the merge was undone. */
export function MergeToast({ text, onUndo, onDone }: { text: string; onUndo: () => Promise<boolean>; onDone: () => void }) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [status, setStatus] = useState<Status>("ready");

  useEffect(() => {
    if (status === "busy") return;
    const timer = window.setTimeout(onDone, status === "undone" ? AFTER_UNDO_MS : SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [status, onDone]);

  async function undo() {
    setStatus("busy");
    setStatus((await onUndo()) ? "undone" : "failed");
  }

  return (
    <div className="merge-toast" role="status">
      <span>{status === "undone" ? t.unmerged : status === "failed" ? t.unmergeFailed : text}</span>
      {(status === "ready" || status === "busy") && (
        <button type="button" className="button" disabled={status === "busy"} onClick={() => void undo()}>
          {status === "busy" ? t.undoingMerge : t.undoMerge}
        </button>
      )}
    </div>
  );
}
