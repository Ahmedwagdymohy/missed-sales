"use client";
import { useMemo, useSyncExternalStore } from "react";
import { DEMO_PATH_KEY, NO_STEPS, readSteps, withStep, type DemoStep, type DemoSteps } from "@/lib/demo-path";

const EVENT = "missed-sales:demo-path";

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(DEMO_PATH_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DEMO_PATH_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Ticks one step of the sample café's path in this browser. Storage blocked: the strip simply stays unticked. */
export function markDemoStep(step: DemoStep): void {
  try {
    const current = readSteps(window.localStorage.getItem(DEMO_PATH_KEY));
    const next = withStep(current, step);
    if (next[step] === current[step] && next.asked === current.asked) return;
    window.localStorage.setItem(DEMO_PATH_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // nothing to remember with
  }
}

/** The visitor's steps so far. Nothing is done on the server render, so the first paint matches. */
export function useDemoPath(): DemoSteps {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => (raw === null ? NO_STEPS : readSteps(raw)), [raw]);
}
