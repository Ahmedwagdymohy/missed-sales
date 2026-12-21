// Requests recorded at the counter wait here, in this phone's storage, until the server has them.
// Pure apart from the storage and event target passed in, so it runs in tests and on the server.

export type Pending = {
  key: string;
  said: string;
  via: "typed" | "voice" | "repeat";
  askedAt: string;
  sentAt?: string;
  failedAt?: string;
};

export type QueueStore = {
  getRaw(): string | null;
  subscribe(callback: () => void): () => void;
  update(change: (list: Pending[]) => Pending[]): boolean;
};

export const QUEUE_MAX = 200;
export const QUEUE_EVENT = "missed-sales:queue";

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VIAS: ReadonlySet<string> = new Set(["typed", "voice", "repeat"]);

export function queueKey(code: string): string {
  return `missed-sales:queue:${code}`;
}

function isTime(value: unknown): value is string {
  return typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value));
}

function toPending(value: unknown): Pending | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  if (typeof entry.key !== "string" || !KEY_PATTERN.test(entry.key)) return null;
  if (typeof entry.said !== "string" || !entry.said.trim() || entry.said.length > 120) return null;
  if (typeof entry.via !== "string" || !VIAS.has(entry.via)) return null;
  if (!isTime(entry.askedAt)) return null;
  const pending: Pending = { key: entry.key, said: entry.said, via: entry.via as Pending["via"], askedAt: entry.askedAt };
  if (isTime(entry.sentAt)) pending.sentAt = entry.sentAt;
  if (isTime(entry.failedAt)) pending.failedAt = entry.failedAt;
  return pending;
}

/** Oldest first. Bad JSON gives an empty queue; bad or repeated entries are dropped. */
export function readQueue(raw: string | null): Pending[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const list: Pending[] = [];
  for (const value of parsed) {
    const pending = toPending(value);
    if (!pending || seen.has(pending.key)) continue;
    seen.add(pending.key);
    list.push(pending);
  }
  return list.slice(-QUEUE_MAX);
}

/** JSON for storage, keeping the newest QUEUE_MAX entries. */
export function writeQueue(list: Pending[]): string {
  return JSON.stringify(list.slice(-QUEUE_MAX));
}

/** Adds to the end. A key already queued is not added twice; past QUEUE_MAX the oldest go. */
/** Adds an entry. One that readQueue would drop (bad key, empty or over-long words) is refused, so the list never holds it. */
export function enqueue(list: Pending[], item: Pending): Pending[] {
  if (!toPending(item) || list.some((entry) => entry.key === item.key)) return list;
  return [...list, item].slice(-QUEUE_MAX);
}

export function settle(list: Pending[], key: string): Pending[] {
  return list.filter((entry) => entry.key !== key);
}

/** The oldest entry not already being sent. */
export function nextToSend(list: Pending[], skip: Set<string>): Pending | undefined {
  return list.find((entry) => !skip.has(entry.key));
}

/** Worth trying again later: no connection, a timeout, too many requests or a server error. */
export function retryable(status: number | "network"): boolean {
  if (status === "network") return true;
  return status === 408 || status === 429 || status >= 500;
}

/** A key for one request. Uses `random` (e.g. crypto.randomUUID); falls back if it fails or is too short. */
export function newKey(random: () => string): string {
  let made = "";
  try {
    made = String(random()).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  } catch {
    made = "";
  }
  if (made.length >= 8) return made;
  const fallback = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`.replace(/[^A-Za-z0-9]/g, "");
  return fallback.padEnd(8, "0").slice(0, 64);
}

/**
 * The queue for one shop's counter, in the storage given. Every change reads storage fresh and writes
 * straight back, so two tabs never overwrite each other's entries.
 */
export function makeQueueStore(storage: Pick<Storage, "getItem" | "setItem">, target: EventTarget, code: string): QueueStore {
  const storageKey = queueKey(code);

  function getRaw(): string | null {
    try {
      return storage.getItem(storageKey);
    } catch {
      return null;
    }
  }

  function subscribe(callback: () => void): () => void {
    const onStorage = (event: Event) => {
      const key = (event as Event & { key?: string | null }).key;
      if (key === storageKey || key === null) callback();
    };
    const onChange = (event: Event) => {
      const detail = (event as Event & { detail?: unknown }).detail;
      if (detail === undefined || detail === code) callback();
    };
    target.addEventListener("storage", onStorage);
    target.addEventListener(QUEUE_EVENT, onChange);
    return () => {
      target.removeEventListener("storage", onStorage);
      target.removeEventListener(QUEUE_EVENT, onChange);
    };
  }

  function update(change: (list: Pending[]) => Pending[]): boolean {
    try {
      const next = change(readQueue(storage.getItem(storageKey)));
      storage.setItem(storageKey, writeQueue(next));
    } catch {
      return false;
    }
    target.dispatchEvent(new CustomEvent(QUEUE_EVENT, { detail: code }));
    return true;
  }

  return { getRaw, subscribe, update };
}
