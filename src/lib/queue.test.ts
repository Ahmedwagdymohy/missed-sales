import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QUEUE_EVENT,
  QUEUE_MAX,
  enqueue,
  makeQueueStore,
  newKey,
  nextToSend,
  queueKey,
  readQueue,
  retryable,
  settle,
  writeQueue,
  type Pending,
} from "./queue.ts";

const KEY = /^[A-Za-z0-9_-]{8,64}$/;

function pending(n: number, extra: Partial<Pending> = {}): Pending {
  return { key: `key-${String(n).padStart(5, "0")}`, said: `oat milk ${n}`, via: "typed", askedAt: "2026-12-11T10:00:00.000Z", ...extra };
}

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

test("queueKey names the queue per shop code", () => {
  assert.equal(queueKey("cafe-nour"), "missed-sales:queue:cafe-nour");
});

test("readQueue treats missing or corrupt storage as an empty queue", () => {
  assert.deepEqual(readQueue(null), []);
  assert.deepEqual(readQueue(""), []);
  assert.deepEqual(readQueue("{not json"), []);
  assert.deepEqual(readQueue('{"key":"abcdefgh"}'), []);
  assert.deepEqual(readQueue("null"), []);
  assert.deepEqual(readQueue("42"), []);
});

test("readQueue drops bad entries and keeps good ones in order", () => {
  const good = pending(1, { sentAt: "2026-12-11T10:05:00.000Z" });
  const raw = JSON.stringify([
    null,
    "text",
    { ...pending(2), key: "short" },
    { ...pending(3), key: "has space here" },
    { ...pending(4), said: "   " },
    { ...pending(5), said: "x".repeat(121) },
    { ...pending(6), via: "fax" },
    { ...pending(7), askedAt: "yesterday-ish" },
    { ...pending(8), askedAt: 12 },
    good,
    { ...pending(9), sentAt: "nonsense", failedAt: "2026-12-12T10:00:00.000Z", extra: true },
  ]);
  assert.deepEqual(readQueue(raw), [good, { ...pending(9), failedAt: "2026-12-12T10:00:00.000Z" }]);
});

test("readQueue drops repeated keys, keeping the first", () => {
  const first = pending(1);
  const again = { ...pending(1), said: "second copy" };
  assert.deepEqual(readQueue(JSON.stringify([first, again, pending(2)])), [first, pending(2)]);
});

test("readQueue keeps only the newest QUEUE_MAX of oversize input", () => {
  const list = Array.from({ length: QUEUE_MAX + 30 }, (_, n) => pending(n));
  const read = readQueue(JSON.stringify(list));
  assert.equal(read.length, QUEUE_MAX);
  assert.equal(read[0].key, pending(30).key);
  assert.equal(read.at(-1)?.key, pending(QUEUE_MAX + 29).key);
});

test("writeQueue round-trips and caps at QUEUE_MAX, newest kept", () => {
  const list = [pending(1), pending(2, { via: "voice", sentAt: "2026-12-11T10:01:00.000Z" })];
  assert.deepEqual(readQueue(writeQueue(list)), list);
  assert.equal(writeQueue([]), "[]");
  const big = Array.from({ length: QUEUE_MAX + 5 }, (_, n) => pending(n));
  const written = JSON.parse(writeQueue(big)) as Pending[];
  assert.equal(written.length, QUEUE_MAX);
  assert.equal(written[0].key, pending(5).key);
});

test("enqueue appends, ignores a key already queued and drops the oldest past the max", () => {
  const one = enqueue([], pending(1));
  assert.deepEqual(one, [pending(1)]);
  const two = enqueue(one, pending(2));
  assert.deepEqual(two.map((entry) => entry.key), [pending(1).key, pending(2).key]);
  assert.equal(enqueue(two, { ...pending(1), said: "again" }), two);

  const full = Array.from({ length: QUEUE_MAX }, (_, n) => pending(n));
  const over = enqueue(full, pending(QUEUE_MAX));
  assert.equal(over.length, QUEUE_MAX);
  assert.equal(over[0].key, pending(1).key);
  assert.equal(over.at(-1)?.key, pending(QUEUE_MAX).key);
  assert.equal(full.length, QUEUE_MAX, "input not mutated");
});

test("settle removes only the matching key", () => {
  const list = [pending(1), pending(2), pending(3)];
  assert.deepEqual(settle(list, pending(2).key), [pending(1), pending(3)]);
  assert.deepEqual(settle(list, "missing-key"), list);
  assert.deepEqual(settle([], pending(1).key), []);
  assert.equal(list.length, 3, "input not mutated");
});

test("nextToSend gives the oldest entry not being sent", () => {
  const list = [pending(1), pending(2), pending(3)];
  assert.equal(nextToSend(list, new Set()), list[0]);
  assert.equal(nextToSend(list, new Set([pending(1).key])), list[1]);
  assert.equal(nextToSend(list, new Set([pending(1).key, pending(2).key, pending(3).key])), undefined);
  assert.equal(nextToSend([], new Set()), undefined);
});

test("retryable: no connection, timeouts, too many and server errors are retried; other 4xx are not", () => {
  const table: [number | "network", boolean][] = [
    ["network", true],
    [408, true],
    [429, true],
    [500, true],
    [502, true],
    [503, true],
    [504, true],
    [400, false],
    [401, false],
    [403, false],
    [404, false],
    [409, false],
    [413, false],
    [422, false],
    [200, false],
    [201, false],
  ];
  for (const [status, expected] of table) assert.equal(retryable(status), expected, String(status));
});

test("newKey uses the random source when it gives a valid key", () => {
  assert.equal(newKey(() => "123e4567-e89b-42d3-a456-426614174000"), "123e4567-e89b-42d3-a456-426614174000");
  assert.equal(newKey(() => "abc{}def.ghi!jkl"), "abcdefghijkl");
  assert.equal(newKey(() => "a".repeat(100)).length, 64);
  if (typeof crypto.randomUUID === "function") assert.match(newKey(() => crypto.randomUUID()), KEY);
});

test("newKey falls back when the random source is short, empty or throws", () => {
  const short = newKey(() => "abc");
  const empty = newKey(() => "");
  const thrown = newKey(() => {
    throw new Error("no crypto");
  });
  for (const key of [short, empty, thrown]) assert.match(key, KEY);
  assert.notEqual(newKey(() => ""), newKey(() => ""));
});

test("makeQueueStore reads, updates and notifies its own subscribers", () => {
  const storage = fakeStorage();
  const target = new EventTarget();
  const store = makeQueueStore(storage, target, "cafe-nour");
  let calls = 0;
  const stop = store.subscribe(() => calls++);

  assert.equal(store.getRaw(), null);
  assert.equal(store.update((list) => enqueue(list, pending(1))), true);
  assert.equal(calls, 1);
  assert.equal(store.getRaw(), storage.data.get(queueKey("cafe-nour")));
  assert.equal(store.getRaw(), store.getRaw(), "stable snapshot between changes");
  assert.deepEqual(readQueue(store.getRaw()), [pending(1)]);

  store.update((list) => settle(list, pending(1).key));
  assert.deepEqual(readQueue(store.getRaw()), []);
  assert.equal(calls, 2);

  stop();
  store.update((list) => enqueue(list, pending(2)));
  assert.equal(calls, 2, "no calls after unsubscribe");
});

test("makeQueueStore reads fresh on every update, so another tab's entries are kept", () => {
  const storage = fakeStorage();
  const target = new EventTarget();
  const tabA = makeQueueStore(storage, target, "cafe-nour");
  const tabB = makeQueueStore(storage, new EventTarget(), "cafe-nour");
  tabA.update((list) => enqueue(list, pending(1)));
  tabB.update((list) => enqueue(list, pending(2)));
  tabA.update((list) => enqueue(list, pending(3)));
  assert.deepEqual(readQueue(tabA.getRaw()).map((entry) => entry.key), [pending(1).key, pending(2).key, pending(3).key]);
});

test("makeQueueStore repairs corrupt storage on the next update", () => {
  const storage = fakeStorage({ [queueKey("cafe-nour")]: "{broken" });
  const store = makeQueueStore(storage, new EventTarget(), "cafe-nour");
  assert.deepEqual(readQueue(store.getRaw()), []);
  assert.equal(store.update((list) => enqueue(list, pending(1))), true);
  assert.deepEqual(readQueue(store.getRaw()), [pending(1)]);
});

test("makeQueueStore listens to storage events for its key only and to its own shop's change event", () => {
  const target = new EventTarget();
  const store = makeQueueStore(fakeStorage(), target, "cafe-nour");
  let calls = 0;
  store.subscribe(() => calls++);

  target.dispatchEvent(Object.assign(new Event("storage"), { key: queueKey("cafe-nour") }));
  assert.equal(calls, 1);
  target.dispatchEvent(Object.assign(new Event("storage"), { key: "something-else" }));
  assert.equal(calls, 1);
  target.dispatchEvent(Object.assign(new Event("storage"), { key: null }));
  assert.equal(calls, 2, "storage.clear() in another tab");
  target.dispatchEvent(new CustomEvent(QUEUE_EVENT, { detail: "other-shop" }));
  assert.equal(calls, 2);
  target.dispatchEvent(new CustomEvent(QUEUE_EVENT, { detail: "cafe-nour" }));
  assert.equal(calls, 3);
});

test("makeQueueStore reports blocked or full storage without throwing or notifying", () => {
  const target = new EventTarget();
  let calls = 0;
  const full = makeQueueStore(
    {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    },
    target,
    "cafe-nour",
  );
  full.subscribe(() => calls++);
  assert.equal(full.update((list) => enqueue(list, pending(1))), false);
  assert.equal(calls, 0);

  const blocked = makeQueueStore(
    {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {},
    },
    new EventTarget(),
    "cafe-nour",
  );
  assert.equal(blocked.getRaw(), null);
  assert.equal(blocked.update((list) => list), false);
});

test("enqueue refuses an entry readQueue would drop, so a saved request never vanishes on the next read", () => {
  const long: Pending = { key: "abcdefgh12", said: "x".repeat(121), via: "voice", askedAt: new Date().toISOString() };
  assert.deepEqual(enqueue([], long), []);
  const ok: Pending = { ...long, said: "x".repeat(120) };
  assert.equal(readQueue(writeQueue(enqueue([], ok))).length, 1);
});
