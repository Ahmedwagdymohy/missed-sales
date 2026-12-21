"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { backend, visitorTag } from "@/lib/backend";
import { cleanSaid } from "@/lib/normalize";
import { groupingNote } from "@/lib/grouping-note";
import { enqueue, makeQueueStore, newKey, nextToSend, readQueue, retryable, settle, type Pending } from "@/lib/queue";
import { Mark } from "@/components/Mark";
import { SPEECH_LANGS } from "@/lib/speech-lang";
import { isShopRole, type ShopRole } from "@/lib/team";
import { LangSwitch } from "@/components/i18n/LangSwitch";
import { useLang } from "@/components/i18n/useLang";
import { DemoPath } from "@/components/demo/DemoPath";
import { markDemoStep } from "@/components/demo/useDemoPath";
import { CallbackForm } from "./CallbackForm";
import { useSpeech } from "./useSpeech";
import { STRINGS } from "./strings";
import "./counter.css";

type Frequent = { name_en: string; name_ar: string | null; asks: number };
type Item = { name_en: string; name_ar: string | null };
type MatchedBy = "known" | "ai" | "fuzzy" | "new";
type Via = Pending["via"];

/** Why a row failed, as a code: the words are chosen at render, in the interface language. Server text stays as sent. */
type FailMessage = { kind: "gaveUp" } | { kind: "refused" } | { kind: "server"; text: string };

/** What the error line under the input says, as a code for the same reason. */
type FormError = FailMessage | { kind: "empty" } | { kind: "notStored" } | { kind: "notStoredOnline" };

/** One line of "Recorded on this phone". Waiting rows come from storage; sent and failed rows live in memory. */
type ShiftRow = {
  key: string;
  said: string;
  askedAt: string;
  state: "waiting" | "sent" | "failed" | "undone";
  item?: Item;
  matchedBy?: MatchedBy;
  /** Whether AI grouping was working when the server grouped it. */
  aiOn?: boolean;
  weekCount?: number;
  message?: FailMessage;
};

/** What the result slot under the form shows for the latest record. */
type Result = { kind: "sent"; row: ShiftRow } | { kind: "queued"; key: string } | { kind: "failed"; row: ShiftRow };

type Outcome =
  | { kind: "sent"; item: Item; matchedBy: MatchedBy; aiOn: boolean; weekCount: number }
  | { kind: "rejected"; message: FailMessage }
  | { kind: "retry" };

/** Where an undo stands while it isn't finished: on its way, or stopped with a reason to show under the row. */
type UndoNote = { kind: "busy" } | { kind: "network" } | { kind: "server"; text: string };

type UndoOutcome = { kind: "removed" } | { kind: "server"; text: string } | { kind: "network" };

/** Who is signed in at this counter, when they belong to the shop. Null for an anonymous counter. */
type CounterRole = { role: ShopRole; name: string | null };

const SEND_TIMEOUT_MS = 8000;
/** How long after recording the Undo button stays. The server allows 15 minutes, so a slow undo still lands. */
const UNDO_MS = 120_000;
const FLUSH_EVERY_MS = 15000;
const GIVE_UP_AFTER_MS = 24 * 60 * 60 * 1000;
const SHOWN_ROWS = 8;
/** How long a recorded result stays on screen when nobody touches it. Undo stays on the row for 2 minutes. */
const TOAST_MS = 6000;
const KEPT_ROWS = 20;

type Strings = (typeof STRINGS)[keyof typeof STRINGS];

function failText(message: FailMessage | undefined, t: Strings): string {
  if (!message) return "";
  if (message.kind === "server") return message.text;
  return message.kind === "gaveUp" ? t.gaveUp : t.refused;
}

function errorText(error: FormError, t: Strings): string {
  if (error.kind === "empty") return t.empty;
  if (error.kind === "notStored") return t.notStored;
  if (error.kind === "notStoredOnline") return t.notStoredOnline;
  return failText(error, t);
}

// ---- Storage: one queue store per counter code, created lazily on the client only. ----

/** localStorage, or a stand-in when the browser blocks it. Reads never throw; writes throw so update() reports false. */
function phoneStorage(): Pick<Storage, "getItem" | "setItem"> {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  return {
    getItem(key) {
      try {
        return storage ? storage.getItem(key) : null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      if (!storage) throw new Error("Storage is blocked.");
      storage.setItem(key, value);
    },
  };
}

const stores = new Map<string, ReturnType<typeof makeQueueStore>>();

function storeFor(code: string) {
  let store = stores.get(code);
  if (!store) {
    store = makeQueueStore(phoneStorage(), window, code);
    stores.set(code, store);
  }
  return store;
}

// ---- Connection: navigator.onLine as an external store. True on the server. ----

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function onlineNow() {
  return navigator.onLine;
}

function onlineOnServer() {
  return true;
}

function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, onlineNow, onlineOnServer);
}

// ---- Sending ----

function randomKey(): string {
  if (typeof crypto.randomUUID === "function") return newKey(() => crypto.randomUUID());
  return newKey(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join(""));
}

function visitorOrNull(): string | null {
  try {
    return visitorTag();
  } catch {
    return null;
  }
}

function timeoutSignal(): AbortSignal {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(SEND_TIMEOUT_MS);
  // Older browsers (iOS Safari 15): the same timeout by hand, so a hung send can't stall every flush.
  const controller = new AbortController();
  setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  return controller.signal;
}

/** One POST /api/asks. Never throws: a dropped connection or a timeout comes back as "retry". */
async function post(code: string, entry: Pending, sentAt: string): Promise<Outcome> {
  let response: Response;
  try {
    response = await fetch("/api/asks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, said: entry.said, via: entry.via, visitor: visitorOrNull(), key: entry.key, askedAt: entry.askedAt, sentAt }),
      signal: timeoutSignal(),
    });
  } catch {
    return { kind: "retry" };
  }
  const body: { message?: string; item?: Item; matchedBy?: MatchedBy; aiOn?: boolean; weekCount?: number } = await response.json().catch(() => ({}));
  if (response.ok && body.item) {
    return { kind: "sent", item: body.item, matchedBy: body.matchedBy ?? "known", aiOn: body.aiOn === true, weekCount: body.weekCount ?? 1 };
  }
  if (response.ok || retryable(response.status)) return { kind: "retry" };
  return { kind: "rejected", message: body.message ? { kind: "server", text: body.message } : { kind: "refused" } };
}

/** One DELETE /api/asks for the request sent under `key`. Never throws. */
async function removeAsk(code: string, key: string): Promise<UndoOutcome> {
  let response: Response;
  try {
    response = await fetch("/api/asks", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, key, visitor: visitorOrNull() }),
      signal: timeoutSignal(),
    });
  } catch {
    return { kind: "network" };
  }
  if (response.ok) return { kind: "removed" };
  const body: { message?: string } = await response.json().catch(() => ({}));
  return typeof body.message === "string" && body.message ? { kind: "server", text: body.message } : { kind: "network" };
}

/** The signed-in person's role in this shop, or null: signed out, not a member, or no answer. Never throws. */
async function loadRole(code: string): Promise<CounterRole | null> {
  try {
    const { data } = await backend().auth.getSession();
    if (!data?.session?.user) return null;
    const answer = await backend().rpc("counter_role", { p_code: code });
    if (answer.error || !answer.data || typeof answer.data !== "object") return null;
    const found = answer.data as { role?: unknown; name?: unknown };
    if (!isShopRole(found.role)) return null;
    const name = typeof found.name === "string" && found.name.trim() ? found.name.trim() : null;
    return { role: found.role, name };
  } catch {
    return null;
  }
}

/** Tags a sent request to the signed-in team member. Best effort: never waits, never reports. */
function claimAsk(code: string, key: string): void {
  try {
    void Promise.resolve(backend().rpc("claim_ask", { p_code: code, p_key: key })).catch(() => undefined);
  } catch {
    // Attribution is a nice-to-have; the request itself is already saved.
  }
}

function sentRow(entry: Pending, outcome: Extract<Outcome, { kind: "sent" }>): ShiftRow {
  return { key: entry.key, said: entry.said, askedAt: entry.askedAt, state: "sent", item: outcome.item, matchedBy: outcome.matchedBy, aiOn: outcome.aiOn, weekCount: outcome.weekCount };
}

function waitingRow(entry: Pending): ShiftRow {
  return { key: entry.key, said: entry.said, askedAt: entry.askedAt, state: "waiting" };
}

function failedRow(entry: Pending, message: FailMessage): ShiftRow {
  return { key: entry.key, said: entry.said, askedAt: entry.askedAt, state: "failed", message };
}

function tooOld(entry: Pending): boolean {
  const asked = Date.parse(entry.askedAt);
  return Number.isFinite(asked) && Date.now() - asked > GIVE_UP_AFTER_MS;
}

export function Counter({
  code,
  shop,
  frequent,
  starters = [],
  initialSaid = "",
}: {
  code: string;
  shop: { name: string; area: string | null; isDemo: boolean };
  frequent: Frequent[];
  /** Common requests for this kind of shop, shown as chips while it has no requests of its own yet. */
  starters?: Item[];
  /** Words to start with (from the landing page's field); recorded only when the person presses Record. */
  initialSaid?: string;
}) {
  const [said, setSaid] = useState(initialSaid);
  const [via, setVia] = useState<"typed" | "voice">("typed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [done, setDone] = useState<ShiftRow[]>([]);
  const [sending, setSending] = useState<ReadonlySet<string>>(() => new Set());
  const [result, setResult] = useState<Result | null>(null);
  /** Keys recorded on this page less than UNDO_MS ago: these rows show Undo. */
  const [undoable, setUndoable] = useState<ReadonlySet<string>>(() => new Set());
  const [undoNotes, setUndoNotes] = useState<ReadonlyMap<string, UndoNote>>(() => new Map());
  /** The words of the last request undone, for the screen reader announcement. */
  const [undoneSaid, setUndoneSaid] = useState<string | null>(null);
  const [counterRole, setCounterRole] = useState<CounterRole | null>(null);
  /** The pointer or focus is on the result: it stays until they leave it. */
  const [toastHeld, setToastHeld] = useState(false);
  /** The result whose callback form is open: it stays until the form is done. */
  const [callbackKey, setCallbackKey] = useState<string | null>(null);
  /** The same role, for send callbacks: claims wait for it, so requests flushed on load are tagged too. */
  const rolePromise = useRef<Promise<CounterRole | null> | null>(null);
  /** Undo pressed while the send was on its way: undone as soon as that send settles. */
  const undoAfterSend = useRef(new Set<string>());
  const undoTimers = useRef(new Set<number>());
  const inFlight = useRef(new Set<string>());
  const flushing = useRef(false);
  /** The newest record's key: a slow reply for an older one must not replace what the slot shows. */
  const latest = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const online = useOnline();
  const { lang, dir } = useLang();
  const t = STRINGS[lang];
  /** In Arabic the Arabic name leads when there is one; chips and records still use name_en. */
  const mainName = (item: Item) => (lang === "ar" && item.name_ar ? item.name_ar : item.name_en);
  const speech = useSpeech((heard) => {
    setSaid(heard);
    setVia("voice");
  });

  const subscribeQueue = useCallback((onChange: () => void) => storeFor(code).subscribe(onChange), [code]);
  const queueSnapshot = useCallback(() => storeFor(code).getRaw(), [code]);
  const raw = useSyncExternalStore(subscribeQueue, queueSnapshot, () => null);
  const queue = useMemo(() => readQueue(raw), [raw]);

  const remember = useCallback((row: ShiftRow) => {
    setDone((rows) => [row, ...rows.filter((other) => other.key !== row.key)].slice(0, KEPT_ROWS));
  }, []);

  const markSending = useCallback((key: string, on: boolean) => {
    if (on) inFlight.current.add(key);
    else inFlight.current.delete(key);
    setSending(new Set(inFlight.current));
  }, []);

  const noteUndo = useCallback((key: string, note: UndoNote | null) => {
    setUndoNotes((notes) => {
      const next = new Map(notes);
      if (note) next.set(key, note);
      else next.delete(key);
      return next;
    });
  }, []);

  /** Keeps the row in the list, struck through, and says so to screen readers. */
  const markUndone = useCallback(
    (row: ShiftRow) => {
      remember({ ...row, state: "undone", message: undefined, weekCount: undefined });
      noteUndo(row.key, null);
      setUndoneSaid(row.said);
    },
    [remember, noteUndo],
  );

  /** Asks the server to remove a request it already has. */
  const undoSent = useCallback(
    async (row: ShiftRow) => {
      noteUndo(row.key, { kind: "busy" });
      const outcome = await removeAsk(code, row.key);
      if (outcome.kind === "removed") markUndone(row);
      else noteUndo(row.key, outcome);
    },
    [code, noteUndo, markUndone],
  );

  const claim = useCallback(
    (key: string) => {
      void rolePromise.current?.then((found) => {
        if (found) claimAsk(code, key);
      });
    },
    [code],
  );

  /** Sends one stored entry and settles it. Returns the finished row, or null when it stays queued. */
  const attempt = useCallback(
    async (entry: Pending): Promise<ShiftRow | null> => {
      const store = storeFor(code);
      const sentAt = new Date().toISOString();
      markSending(entry.key, true);
      const outcome = await post(code, entry, sentAt);
      markSending(entry.key, false);
      // Undo was pressed while this send was on its way: finish it now that the send has settled.
      const undoWanted = undoAfterSend.current.delete(entry.key);

      // Give up only on requests the server has had a real chance at: never while this phone is offline.
      if (outcome.kind === "retry" && (!navigator.onLine || !tooOld(entry))) {
        if (undoWanted) {
          if (!navigator.onLine) {
            // Offline: the server can't have it, so dropping it from this phone is the whole undo.
            if (store.update((list) => settle(list, entry.key))) markUndone(waitingRow(entry));
            else noteUndo(entry.key, { kind: "network" });
          } else {
            // Timed out online: the server may have saved it anyway. Keep it queued; the next send is
            // answered as a duplicate and then deleted, so "Undone" only shows once the server agrees.
            undoAfterSend.current.add(entry.key);
          }
        }
        return null;
      }
      const row = outcome.kind === "sent" ? sentRow(entry, outcome) : failedRow(entry, outcome.kind === "rejected" ? outcome.message : { kind: "gaveUp" });
      remember(row);
      store.update((list) => settle(list, entry.key));
      setResult((shown) => (shown?.kind === "queued" && shown.key === entry.key ? { kind: row.state === "sent" ? "sent" : "failed", row } : shown));
      if (row.state === "sent") {
        if (undoWanted) void undoSent(row);
        else claim(entry.key);
      } else if (undoWanted) {
        // Never saved, so there is nothing to undo; the row already says why.
        noteUndo(entry.key, null);
      }
      return row;
    },
    [code, markSending, remember, markUndone, noteUndo, undoSent, claim],
  );

  /** Sends what is waiting, oldest first, one at a time. Stops at the first failure worth retrying. */
  const flush = useCallback(async () => {
    if (flushing.current || !navigator.onLine) return;
    flushing.current = true;
    const tried = new Set<string>();
    try {
      for (;;) {
        const skip = new Set([...inFlight.current, ...tried]);
        const entry = nextToSend(readQueue(storeFor(code).getRaw()), skip);
        if (!entry) break;
        tried.add(entry.key);
        if (!(await attempt(entry))) break;
      }
    } finally {
      flushing.current = false;
    }
  }, [code, attempt]);

  useEffect(() => {
    const first = window.setTimeout(() => void flush(), 0);
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("online", onOnline);
    };
  }, [flush]);

  // The signed-in team member, if any: shown as a chip and used to tag what this phone sends.
  useEffect(() => {
    let cancelled = false;
    const loading = loadRole(code);
    rolePromise.current = loading;
    void loading.then((found) => {
      if (!cancelled) setCounterRole(found);
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  // Pending "hide Undo" timers stop with the page.
  useEffect(() => {
    const timers = undoTimers.current;
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);

  /** Shows Undo for this key for UNDO_MS, then hides it. */
  function allowUndo(key: string) {
    setUndoable((keys) => new Set(keys).add(key));
    const timer = window.setTimeout(() => {
      undoTimers.current.delete(timer);
      setUndoable((keys) => {
        const next = new Set(keys);
        next.delete(key);
        return next;
      });
    }, UNDO_MS);
    undoTimers.current.add(timer);
  }

  function undo(row: ShiftRow) {
    const key = row.key;
    if (undoNotes.get(key)?.kind === "busy" || undoAfterSend.current.has(key)) return;
    // On its way: wait for the send to settle, then undo whichever way it went.
    if (inFlight.current.has(key)) {
      undoAfterSend.current.add(key);
      noteUndo(key, { kind: "busy" });
      return;
    }
    const store = storeFor(code);
    if (readQueue(store.getRaw()).some((entry) => entry.key === key)) {
      if (navigator.onLine) {
        // An earlier send may have reached the server before timing out: send it again (answered as a
        // duplicate if so), then delete it. "Undone" shows only once the server agrees.
        undoAfterSend.current.add(key);
        noteUndo(key, { kind: "busy" });
        void flush();
        return;
      }
      // Offline: drop it here, no network needed.
      if (store.update((list) => settle(list, key))) {
        markUndone(row);
      } else {
        // Storage refused the change, so it will still send: undo it once it has.
        undoAfterSend.current.add(key);
        noteUndo(key, { kind: "busy" });
      }
      return;
    }
    void undoSent(row);
  }

  const hasQueue = queue.length > 0;
  useEffect(() => {
    if (!hasQueue) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void flush();
    }, FLUSH_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [hasQueue, flush]);

  async function record(text: string, how: Via) {
    if (busy) return;
    if (!text.trim()) {
      setError({ kind: "empty" });
      input.current?.focus();
      return;
    }
    setError(null);
    const entry: Pending = { key: randomKey(), said: cleanSaid(text), via: how, askedAt: new Date().toISOString() };
    latest.current = entry.key;
    const stored = storeFor(code).update((list) => enqueue(list, entry));

    if (stored) {
      allowUndo(entry.key);
      setSaid("");
      setVia("typed");
      if ("vibrate" in navigator) navigator.vibrate?.(10);
      // Offline: say so at once. Online: the slot waits for the reply instead of flashing "saved".
      if (!navigator.onLine) setResult({ kind: "queued", key: entry.key });
      const row = await attempt(entry);
      if (latest.current !== entry.key) return;
      setResult(row ? { kind: row.state === "sent" ? "sent" : "failed", row } : { kind: "queued", key: entry.key });
      return;
    }

    // Storage is full or blocked: send straight away and keep the text until it lands.
    setBusy(true);
    try {
      const outcome = await post(code, entry, new Date().toISOString());
      if (outcome.kind === "sent") {
        const row = sentRow(entry, outcome);
        remember(row);
        allowUndo(entry.key);
        claim(entry.key);
        setResult({ kind: "sent", row });
        setSaid("");
        setVia("typed");
        if ("vibrate" in navigator) navigator.vibrate?.(10);
      } else {
        setError(
          outcome.kind === "rejected"
            ? outcome.message
            : navigator.onLine
              ? { kind: "notStoredOnline" }
              : { kind: "notStored" },
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const rows = useMemo(() => {
    const byKey = new Map<string, ShiftRow>();
    for (const entry of queue) byKey.set(entry.key, { key: entry.key, said: entry.said, askedAt: entry.askedAt, state: "waiting" });
    for (const row of done) byKey.set(row.key, row);
    return [...byKey.values()].sort((a, b) => (a.askedAt < b.askedAt ? 1 : a.askedAt > b.askedAt ? -1 : 0));
  }, [queue, done]);

  // Every stored entry counts, including one being sent, so the live status line doesn't change on each attempt.
  const waiting = queue.length;
  const anySent = done.some((row) => row.state === "sent");

  const sentAsked = result?.kind === "sent" ? t.asked(result.row.weekCount ?? 1) : null;

  /** The result card's row as the list knows it now, so an undo shows on both. */
  const resultRow = result ? rows.find((row) => row.key === (result.kind === "queued" ? result.key : result.row.key)) : undefined;
  const resultUndone = resultRow?.state === "undone";

  // A failed undo keeps its button after the 2 minutes, so "Try again" can be acted on.
  const canUndo = (row: ShiftRow | undefined): row is ShiftRow =>
    !!row && (undoable.has(row.key) || undoNotes.get(row.key)?.kind === "network") && (row.state === "sent" || row.state === "waiting");

  function undoNoteText(key: string): string | null {
    const note = undoNotes.get(key);
    if (!note) return null;
    if (note.kind === "busy") return t.undoing;
    return note.kind === "network" ? t.undoNetwork : note.text;
  }


  /** One tap records: the shop's most asked items with their counts (plus what this phone just sent), else starters. */
  const chips = useMemo((): { item: Item; count: number | null; bumped: boolean }[] => {
    if (frequent.length === 0) return starters.slice(0, 8).map((item) => ({ item, count: null, bumped: false }));
    return frequent.slice(0, 8).map((item) => {
      const added = done.filter((row) => row.state === "sent" && row.item?.name_en === item.name_en).length;
      return { item, count: item.asks + added, bumped: added > 0 };
    });
  }, [frequent, starters, done]);

  // The sample café's guide: step 1 once something is recorded here, step 2 once the server has grouped it.
  const recordedHere = rows.length > 0;
  const groupedHere = result?.kind === "sent";
  useEffect(() => {
    if (!shop.isDemo) return;
    if (groupedHere) markDemoStep("grouped");
    else if (recordedHere) markDemoStep("asked");
  }, [shop.isDemo, recordedHere, groupedHere]);

  // A recorded result leaves after a few seconds unless it is being used; a queued or failed one stays.
  const toastKey = result?.kind === "sent" ? result.row.key : null;
  const toastBusy = toastKey !== null && (undoNotes.has(toastKey) || callbackKey === toastKey);
  useEffect(() => {
    if (toastKey === null || toastHeld || toastBusy) return;
    const timer = window.setTimeout(() => {
      setResult((shown) => (shown?.kind === "sent" && shown.row.key === toastKey ? null : shown));
    }, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toastKey, toastHeld, toastBusy]);

  return (
    <div className="counter-column" dir={dir} lang={lang}>
      <header className="counter-header">
        <Link className="brand" href="/" style={{ padding: 0 }}>
          <Mark /> Missed Sales
        </Link>
        <span className="counter-shop">
          <bdi>{shop.name}</bdi>
          {shop.area ? (
            <span className="muted">
              {" "}
              · <bdi>{shop.area}</bdi>
            </span>
          ) : null}
        </span>
      </header>
      <div className="counter-lang">
        <LangSwitch />
      </div>
      {counterRole && (
        <p className="counter-role">
          {t.recordingAs}{" "}
          {counterRole.name ? (
            <>
              <bdi>{counterRole.name}</bdi> · {t.roles[counterRole.role]}
            </>
          ) : (
            t.roles[counterRole.role]
          )}
        </p>
      )}

      {/* The live region stays mounted, so screen readers announce the banner when it appears. */}
      <div role="status">{!online && <p className="offline-strip">{t.offline}</p>}</div>
      {/* Confirms an undo to screen readers; the rows show it to everyone else. */}
      <p className="sr-only" aria-live="polite">
        {undoneSaid !== null ? t.undoneAnnounce(undoneSaid) : ""}
      </p>

      {shop.isDemo && (
        <div className="demo-intro">
          <DemoPath here="counter" />
          <p className="demo-line">{t.demoLine}</p>
        </div>
      )}

      <h1 className="counter-title">{t.title}</h1>

      {chips.length > 0 && (
        <section className="frequent" aria-labelledby="frequent-title">
          <h2 id="frequent-title">{frequent.length > 0 ? t.frequentTitle : t.startersTitle}</h2>
          <ul className="chip-grid">
            {chips.map((chip) => (
              <li key={chip.item.name_en}>
                {/* The chip shows the name in the interface language but always records name_en. */}
                <button type="button" className="chip chip-big" disabled={busy} onClick={() => void record(chip.item.name_en, "repeat")}>
                  <bdi className="chip-name">{mainName(chip.item)}</bdi>
                  {chip.count !== null && (
                    <span key={chip.count} className={`chip-count num${chip.bumped ? " is-bumped" : ""}`}>
                      {chip.count}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form
        className="counter-form"
        onSubmit={(event) => {
          event.preventDefault();
          void record(said, via);
        }}
      >
        <label htmlFor="said" className={chips.length > 0 ? "said-label" : "sr-only"}>
          {chips.length > 0 ? t.typeIt : t.saidLabel}
        </label>
        <div className={`said-bar${speech.listening ? " is-listening" : ""}`}>
          <input
            ref={input}
            id="said"
            className="said-input"
            value={said}
            onChange={(event) => {
              setSaid(event.target.value);
              setVia("typed");
            }}
            placeholder={t.placeholder}
            autoComplete="off"
            enterKeyHint="send"
            dir="auto"
            maxLength={120}
            aria-describedby={error ? "said-error" : "said-hint"}
            aria-invalid={error ? true : undefined}
          />
          {speech.supported && (
            <button
              type="button"
              className={`mic-button${speech.listening ? " is-listening" : ""}`}
              onClick={() => (speech.listening ? speech.stop() : speech.start())}
              aria-pressed={speech.listening}
              aria-label={speech.listening ? t.listening : t.sayIt}
              title={speech.listening ? t.listening : t.sayIt}
            >
              <MicIcon />
            </button>
          )}
          <button type="submit" className="record-button" disabled={busy}>
            {busy ? t.recording : t.record}
          </button>
        </div>
        {speech.supported && (
          <div className="lang-row">
            <label className="hint" htmlFor="listen-lang">
              {t.listenIn}
            </label>
            {/* Its own choice, apart from the interface language: staff may read English and listen in Arabic. */}
            <select id="listen-lang" className="lang-select" value={speech.lang} onChange={(event) => speech.setLang(event.target.value)}>
              {SPEECH_LANGS.map((option) => (
                <option key={option.code} value={option.code} lang={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {error ? (
          <p id="said-error" role="alert" className="field-error">
            {errorText(error, t)}
          </p>
        ) : (
          <p id="said-hint" className="hint">
            {speech.error ?? t.hint}
          </p>
        )}
      </form>

      <section aria-live="polite" className="result-slot">
        {result && (result.kind !== "sent" || result.row.item) && (
          <div
            className={`${
              result.kind === "queued" ? "result result-queued" : result.kind === "failed" ? "result result-failed" : "result"
            }${resultUndone ? " result-undone" : ""}`}
            key={result.kind === "queued" ? result.key : result.row.key}
            onPointerEnter={() => setToastHeld(true)}
            onPointerLeave={() => setToastHeld(false)}
            onFocus={() => setToastHeld(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setToastHeld(false);
            }}
          >
            {result.kind === "sent" && result.row.item && (
              <>
                {lang === "ar" && result.row.item.name_ar ? (
                  <p className="result-head">
                    {t.recorded} <span className="result-item">{result.row.item.name_ar}</span>{" "}
                    <span className="result-alt" lang="en" dir="ltr">
                      {result.row.item.name_en}
                    </span>
                  </p>
                ) : (
                  <p className="result-head">
                    {t.recorded}{" "}
                    <span className="result-item">
                      <bdi>{result.row.item.name_en}</bdi>
                    </span>
                    {result.row.item.name_ar && (
                      <>
                        {" "}
                        <span className="ar result-alt" lang="ar" dir="rtl">
                          {result.row.item.name_ar}
                        </span>
                      </>
                    )}
                  </p>
                )}
                <p className="result-count">
                  {sentAsked?.lead}
                  <strong className="num">{sentAsked?.count}</strong>
                  {sentAsked?.tail}
                </p>
                <p className="result-how">{groupingNote(result.row.matchedBy ?? "known", result.row.aiOn, lang)}</p>
                {!resultUndone && (
                  <CallbackForm
                    key={result.row.key}
                    code={code}
                    askKey={result.row.key}
                    item={result.row.item}
                    isDemo={shop.isDemo}
                    onBusy={(busy) => setCallbackKey(busy ? result.row.key : null)}
                  />
                )}
              </>
            )}
            {result.kind === "queued" &&
              (resultUndone && resultRow ? (
                <p className="result-head">
                  {t.openQuote}
                  <bdi>{resultRow.said}</bdi>
                  {t.closeQuote}
                </p>
              ) : (
                <p>{online ? t.queuedOnline : t.queued}</p>
              ))}
            {result.kind === "failed" && (
              <>
                <p className="result-head">
                  {t.couldntSend} {t.openQuote}
                  <bdi>{result.row.said}</bdi>
                  {t.closeQuote}
                </p>
                <p className="result-how">{failText(result.row.message, t)}</p>
              </>
            )}
            {result.kind !== "failed" && resultRow && undoNoteText(resultRow.key) && undoNotes.get(resultRow.key)?.kind !== "busy" && (
              <p className="undo-note">{undoNoteText(resultRow.key)}</p>
            )}
            <div className="result-actions">
              {resultUndone ? (
                <span className="undone-label">{t.undone}</span>
              ) : (
                result.kind !== "failed" && canUndo(resultRow) && <UndoButton row={resultRow} className="result-dismiss undo-button" busy={undoNotes.get(resultRow.key)?.kind === "busy"} label={t.undo} busyLabel={t.undoing} ariaLabel={t.undoFor(resultRow.said)} onUndo={undo} />
              )}
              <button
                type="button"
                className="result-dismiss"
                onClick={() => {
                  setResult(null);
                  setToastHeld(false);
                  input.current?.focus();
                }}
              >
                {t.logAnother}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="shift" aria-labelledby="shift-title">
        <h2 id="shift-title">{t.shiftTitle}</h2>
        <p className="queue-status" aria-live="polite">
          {waiting > 0 && (
            <>
              {t.waiting(waiting)} {online ? t.retrySoon : t.retryOnline}
            </>
          )}
        </p>
        {rows.length === 0 ? (
          <p className="muted">{t.nothingYet}</p>
        ) : (
          <ul className="shift-list">
            {rows.slice(0, SHOWN_ROWS).map((row) => (
              <li key={row.key} className={`is-${row.state}`}>
                <span className="shift-said">
                  {t.openQuote}
                  <bdi>{row.said}</bdi>
                  {t.closeQuote}
                </span>
                {(row.state === "sent" || (row.state === "undone" && row.item)) && (
                  <span className="muted shift-item">
                    {t.arrow} {row.item ? <bdi>{mainName(row.item)}</bdi> : null}
                  </span>
                )}
                {row.state === "waiting" && <span className="shift-state">{sending.has(row.key) ? t.sending : t.waitingToSend}</span>}
                {row.state === "failed" && (
                  <span className="shift-state">
                    {t.couldntSendColon} {failText(row.message, t)}
                  </span>
                )}
                {row.state === "undone" && <span className="shift-state">{t.undone}</span>}
                {canUndo(row) && <UndoButton row={row} className="undo-button shift-undo" busy={undoNotes.get(row.key)?.kind === "busy"} label={t.undo} busyLabel={t.undoing} ariaLabel={t.undoFor(row.said)} onUndo={undo} />}
                {row.state !== "undone" && undoNotes.has(row.key) && undoNotes.get(row.key)?.kind !== "busy" && (
                  <span className="undo-note">{undoNoteText(row.key)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {shop.isDemo && anySent && (
        <Link className="button button-large owner-link" href="/demo">
          {t.ownerLink}
        </Link>
      )}
    </div>
  );
}

/** A microphone, drawn in the text colour. */
function MicIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <rect x="7" y="2.5" width="6" height="10" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Undo for one recorded request; the handler lives in the counter so it can reach the send queue. */
function UndoButton({ row, className, busy, label, busyLabel, ariaLabel, onUndo }: {
  row: ShiftRow;
  className: string;
  busy: boolean;
  label: string;
  busyLabel: string;
  ariaLabel: string;
  onUndo: (row: ShiftRow) => void;
}) {
  return (
    <button type="button" className={className} onClick={() => onUndo(row)} disabled={busy} aria-label={ariaLabel}>
      {busy ? busyLabel : label}
    </button>
  );
}
