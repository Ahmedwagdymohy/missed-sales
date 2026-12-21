"use client";
import { useCallback, useContext, useSyncExternalStore } from "react";
import { dirOf, isLang, LANG_COOKIE, LANG_EVENT, LANG_STORAGE_KEY, pickLang, type Lang } from "@/lib/i18n";
import { LangContext } from "./LangProvider";

/** The choice made in this tab, so a switch holds even when storage and cookies are blocked. */
let memoryLang: Lang | null = null;

/** Once per page load: if the saved choice and the cookie the server reads have drifted apart, rewrite the cookie. */
let cookieChecked = false;
function syncCookie() {
  if (cookieChecked) return;
  cookieChecked = true;
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    const cookie = document.cookie.match(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]*)`))?.[1] ?? null;
    if (isLang(stored) && stored !== cookie) document.cookie = `${LANG_COOKIE}=${stored}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // storage or cookies blocked: nothing to sync
  }
}

function subscribe(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  syncCookie();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== LANG_STORAGE_KEY) return;
    memoryLang = isLang(event.newValue) ? event.newValue : null;
    onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LANG_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LANG_EVENT, onChange);
  };
}

function savedLang(): string | null {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (stored !== null) return stored;
  } catch {
    // storage blocked: fall through to the cookie
  }
  try {
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function clientLang(initial: Lang): Lang {
  if (memoryLang) return memoryLang;
  if (typeof window === "undefined") return initial;
  const browser = typeof navigator !== "undefined" && navigator.languages ? navigator.languages : [];
  // `initial` is the last preference, so with nothing saved and no en/ar browser language the server's choice stands.
  return pickLang(savedLang(), [...browser, initial]);
}

function setLang(lang: Lang) {
  memoryLang = lang;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // storage blocked: memory and the cookie still carry the choice
  }
  try {
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // cookies blocked
  }
  window.dispatchEvent(new Event(LANG_EVENT));
}

/** The interface language: the server's choice while hydrating, then the saved or browser choice. */
export function useLang(): { lang: Lang; dir: "ltr" | "rtl"; setLang(lang: Lang): void } {
  const initial = useContext(LangContext);
  const getSnapshot = useCallback(() => clientLang(initial), [initial]);
  const getServerSnapshot = useCallback(() => initial, [initial]);
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { lang, dir: dirOf(lang), setLang };
}
