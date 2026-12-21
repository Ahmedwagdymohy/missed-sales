import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_STEPS, nextStep, readSteps, withStep } from "./demo-path.ts";

test("readSteps starts fresh on missing or broken storage", () => {
  assert.deepEqual(readSteps(null), NO_STEPS);
  assert.deepEqual(readSteps("not json"), NO_STEPS);
  assert.deepEqual(readSteps("[1,2]"), NO_STEPS);
  assert.deepEqual(readSteps('{"asked":"yes","grouped":true}'), { asked: false, grouped: true, read: false });
});

test("withStep: grouped ticks asked too; read ticks only itself", () => {
  assert.deepEqual(withStep(NO_STEPS, "grouped"), { asked: true, grouped: true, read: false });
  assert.deepEqual(withStep(NO_STEPS, "read"), { asked: false, grouped: false, read: true });
  assert.deepEqual(withStep(NO_STEPS, "asked"), { asked: true, grouped: false, read: false });
});

test("nextStep walks the three steps in order, then null", () => {
  assert.equal(nextStep(NO_STEPS), "asked");
  assert.equal(nextStep(withStep(NO_STEPS, "asked")), "grouped");
  assert.equal(nextStep(withStep(NO_STEPS, "grouped")), "read");
  assert.equal(nextStep(withStep(withStep(NO_STEPS, "read"), "grouped")), null);
  // Opening the owner's week first leaves the counter steps to do.
  assert.equal(nextStep(withStep(NO_STEPS, "read")), "asked");
});
