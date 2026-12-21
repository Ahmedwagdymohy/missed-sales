import { test } from "node:test";
import assert from "node:assert/strict";
import { groupingNote } from "./grouping-note.ts";

test("a new item says AI grouping is off unless the server said it was on", () => {
  assert.match(groupingNote("new", false, "en"), /AI grouping is off/);
  assert.match(groupingNote("new", undefined, "en"), /owner can merge/);
  assert.equal(groupingNote("new", true, "en"), "New item.");
});

test("known and close-spelling matches never mention AI", () => {
  for (const aiOn of [true, false]) {
    assert.doesNotMatch(groupingNote("known", aiOn, "en"), /AI/);
    assert.doesNotMatch(groupingNote("fuzzy", aiOn, "en"), /AI/);
  }
});

test("every note exists in Arabic", () => {
  for (const by of ["known", "fuzzy", "ai", "new"] as const) {
    assert.ok(groupingNote(by, false, "ar").length > 0);
    assert.notEqual(groupingNote(by, false, "ar"), groupingNote(by, false, "en"));
  }
});
