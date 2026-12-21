"use client";
import { useMemo, useSyncExternalStore } from "react";
import { DEMO_CALLBACKS_KEY, readDemoCallbacks, withDemoCallback, type DemoCallback } from "@/lib/demo-callbacks";

const EVENT = "missed-sales:demo-callbacks";

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(DEMO_CALLBACKS_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DEMO_CALLBACKS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Saves one of the sample café's callbacks in this browser. False when storage is blocked. */
export function saveDemoCallback(entry: DemoCallback): boolean {
  try {
    const list = withDemoCallback(readDemoCallbacks(window.localStorage.getItem(DEMO_CALLBACKS_KEY)), entry);
    window.localStorage.setItem(DEMO_CALLBACKS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

/** Removes the one given with this request. */
export function removeDemoCallback(key: string): void {
  try {
    const list = readDemoCallbacks(window.localStorage.getItem(DEMO_CALLBACKS_KEY)).filter((entry) => entry.key !== key);
    window.localStorage.setItem(DEMO_CALLBACKS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // nothing stored
  }
}

/** This visitor's sample-café callbacks; none on the server render. */
export function useDemoCallbacks(): DemoCallback[] {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => readDemoCallbacks(raw), [raw]);
}
