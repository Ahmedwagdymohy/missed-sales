"use client";
import { createContext, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";

/** The language the server rendered with. useLang uses it as the server snapshot. */
export const LangContext = createContext<Lang>("en");

export function LangProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  return <LangContext.Provider value={initial}>{children}</LangContext.Provider>;
}
