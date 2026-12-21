import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_CALLBACKS_MAX, inventedPhone, readDemoCallbacks, withDemoCallback } from "./demo-callbacks.ts";

const entry = (key: string, phone = inventedPhone(1)) => ({ key, name_en: "Cold brew", phone, lang: "en" as const, at: "2026-12-21T10:00:00.000Z" });

test("inventedPhone stays in the invented +20 100 000 02xx range", () => {
  assert.equal(inventedPhone(0), "201000000200");
  assert.equal(inventedPhone(7), "201000000207");
  assert.equal(inventedPhone(199), "201000000299");
  assert.equal(inventedPhone(-3), "201000000203");
});

test("readDemoCallbacks keeps only well-formed entries with invented numbers", () => {
  assert.deepEqual(readDemoCallbacks(null), []);
  assert.deepEqual(readDemoCallbacks("{"), []);
  const raw = JSON.stringify([entry("a"), entry("b", "201001234567"), { key: "c" }, entry("d")]);
  assert.deepEqual(readDemoCallbacks(raw).map((e) => e.key), ["a", "d"]);
});

test("withDemoCallback replaces the same request and keeps at most the newest entries", () => {
  let list = withDemoCallback([], entry("a"));
  list = withDemoCallback(list, { ...entry("a"), lang: "ar" });
  assert.equal(list.length, 1);
  assert.equal(list[0].lang, "ar");
  for (let i = 0; i < DEMO_CALLBACKS_MAX + 3; i++) list = withDemoCallback(list, entry(`k${i}`));
  assert.equal(list.length, DEMO_CALLBACKS_MAX);
  assert.equal(list.at(-1)?.key, `k${DEMO_CALLBACKS_MAX + 2}`);
});
